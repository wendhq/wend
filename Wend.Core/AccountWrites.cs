using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Wend.Core;

/// <summary>
/// Writes to an account that stay correct when several requests reach it at once.
/// </summary>
public class AccountWrites(WendDbContext db, IOptions<IdentityOptions> options)
{
    // Each lost try means another request did get its write in, so running out takes a crowd.
    private const int MaxTries = 10;

    /// <summary>
    /// Counts a try at the password as a failure before the password is looked at, and re-reads
    /// <paramref name="user"/>, so the caller works on current values. Call
    /// <see cref="ClearAttemptsAsync"/> if the password was right. False means the try is refused:
    /// the account is locked, or does not exist. The password must not be checked then.
    ///
    /// The lockout check and the count are one UPDATE, so both always use current values.
    /// </summary>
    public async Task<bool> StartAttemptAsync(WendUser user)
    {
        var lockout = options.Value.Lockout;
        var now = DateTimeOffset.UtcNow;
        var lockedUntil = now + lockout.DefaultLockoutTimeSpan;
        var max = lockout.MaxFailedAccessAttempts;

        // The try that reaches the limit sets the lockout and starts the count over, as Identity
        // does. A new concurrency stamp makes Identity's own writes, which save every column, fail
        // rather than put an older count back. RetryAsync is for those writes.
        var counted = await db.Users
            .Where(u => u.Id == user.Id
                && (!u.LockoutEnabled || u.LockoutEnd == null || u.LockoutEnd < now))
            .ExecuteUpdateAsync(set => set
                .SetProperty(u => u.LockoutEnd,
                    u => u.AccessFailedCount + 1 >= max ? lockedUntil : u.LockoutEnd)
                .SetProperty(u => u.AccessFailedCount,
                    u => u.AccessFailedCount + 1 >= max ? 0 : u.AccessFailedCount + 1)
                .SetProperty(u => u.ConcurrencyStamp, Guid.NewGuid().ToString()));

        return counted == 1 && await ReloadAsync(user);
    }

    /// <summary>
    /// The password was right: starts the count over and lifts the lockout. A lockout found here was
    /// set after the attempt started, since the attempt would have been refused otherwise, and it
    /// counted this right password as a failure.
    ///
    /// Does NOT re-read <paramref name="user"/>. A cookie has to carry the security stamp that
    /// belongs to the password that was checked. If the password was reset in the meantime, a
    /// re-read would give the old password a session that survives the reset.
    /// </summary>
    public Task ClearAttemptsAsync(WendUser user) =>
        db.Users
            .Where(u => u.Id == user.Id)
            .ExecuteUpdateAsync(set => set
                .SetProperty(u => u.LockoutEnd, (DateTimeOffset?)null)
                .SetProperty(u => u.AccessFailedCount, 0)
                .SetProperty(u => u.ConcurrencyStamp, Guid.NewGuid().ToString()));

    /// <summary>
    /// Re-reads <paramref name="user"/> and runs one of Identity's own writes, again if something
    /// else wrote to the account in between. <paramref name="write"/> must hold every check it
    /// depends on, because <paramref name="user"/> can have changed before each try.
    /// </summary>
    public async Task<IdentityResult> RetryAsync(WendUser user, Func<Task<IdentityResult>> write)
    {
        for (var tries = 0; tries < MaxTries && await ReloadAsync(user); tries++)
        {
            var result = await ReportTakenAddressAsync(write);
            if (!LostToAnotherWrite(result)) return result;
        }
        return IdentityResult.Failed(new IdentityErrorDescriber().ConcurrencyFailure());
    }

    /// <summary>
    /// Runs one of Identity's own writes. If the database refuses it because another request took the
    /// address first, the answer is the same as when Identity finds the address taken itself.
    /// </summary>
    public static async Task<IdentityResult> ReportTakenAddressAsync(Func<Task<IdentityResult>> write)
    {
        try
        {
            return await write();
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            {
                SqlState: PostgresErrorCodes.UniqueViolation,
                // The address is both the email and the user name, so either index can refuse it.
                // Any other index is a bug, and has to surface as one.
                ConstraintName: "EmailIndex" or "UserNameIndex",
            })
        {
            // No address in the description: callers read the code, and it must never be logged.
            return IdentityResult.Failed(new IdentityErrorDescriber().DuplicateEmail(""));
        }
    }

    public static bool LostToAnotherWrite(IdentityResult result) =>
        result.Errors.Any(e => e.Code == nameof(IdentityErrorDescriber.ConcurrencyFailure));

    // A query would hand back the copy this context already tracks. Reload overwrites it, and
    // detaches it if the row is gone.
    private async Task<bool> ReloadAsync(WendUser user)
    {
        var entry = db.Entry(user);
        await entry.ReloadAsync();
        return entry.State != EntityState.Detached;
    }
}
