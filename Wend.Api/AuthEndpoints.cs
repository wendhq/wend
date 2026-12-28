using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Wend.Core;

namespace Wend.Api;

public static class AuthEndpoints
{
    // RFC 5321's maximum path length — an outer bound before anything else looks at the value.
    private const int MaxEmailLength = 254;

    // An unknown address must cost the same as a real one. Without this, "no such user" returns in
    // the time of a database read while a real user costs a full password hash — a timing oracle
    // that enumerates the user table however generic the response body is.
    //
    // Built from a directly-constructed hasher rather than the container's: IPasswordHasher<TUser>
    // is registered SCOPED, so a singleton holding one fails startup DI validation. The verify call
    // in the handler still uses the injected hasher; only this fixed hash is built here.
    private static readonly WendUser DummyUser = new()
    {
        UserName = "unknown@example.invalid",
        Email = "unknown@example.invalid",
    };

    private static readonly string DummyPasswordHash =
        new PasswordHasher<WendUser>().HashPassword(DummyUser, "the password of an account that does not exist");

    private static readonly IdentityResult AlreadyVerified = IdentityResult.Failed();

    /// <param name="publicBaseUrl">
    /// Origin to build emailed links from, e.g. "https://wend.example". Null only in Development,
    /// where the request's host is used instead. See the Host-header note on SendConfirmationAsync.
    /// </param>
    public static RouteGroupBuilder MapAuthEndpoints(this RouteGroupBuilder group, string? publicBaseUrl)
    {
        // Anonymous by design — nobody is signed in while registering. These routes carry no
        // ICurrentUser guard, unlike every board route.
        group.MapPost("/register", async (RegisterRequest req, UserManager<WendUser> users,
            IAuthEmailSender email, HttpRequest http, ILoggerFactory loggerFactory) =>
        {
            var address = req.Email?.Trim() ?? "";
            var displayName = DisplayNames.Clean(req.DisplayName);
            var password = req.Password ?? "";

            // ─── Everything that depends ONLY on the caller's own input is checked first. ───
            // Refusing malformed input is safe: it says nothing about who is registered. But it
            // must happen BEFORE the existence lookup, or the 400 becomes an oracle — a caller
            // sending a deliberately weak password would get 400 for a free address (the policy
            // ran) and 204 for a taken one (it did not). One request per address, whole user
            // table enumerated. AuthRegisterTests guards this ordering; do not reorder.
            if (address.Length is 0 or > MaxEmailLength) return Results.BadRequest();
            if (!new EmailAddressAttribute().IsValid(address)) return Results.BadRequest();
            if (displayName.Length is 0 or > DisplayNames.MaxLength) return Results.BadRequest();

            var candidate = new WendUser { UserName = address, Email = address, DisplayName = displayName };
            foreach (var validator in users.PasswordValidators)
            {
                if (!(await validator.ValidateAsync(users, candidate, password)).Succeeded)
                    return Results.BadRequest();
            }

            // ─── From here on, every outcome answers 204. ───
            if (await users.FindByEmailAsync(address) is { } existing)
            {
                // An unconfirmed account gets a fresh link — that is also how a real owner
                // reclaims an address a bot registered first. A confirmed one is left alone.
                // Both answer exactly as a brand-new registration does.
                if (!existing.EmailConfirmed)
                    await SendConfirmationAsync(existing, users, email, http, publicBaseUrl);
                return Results.NoContent();
            }

            var result = await users.CreateAsync(candidate, password);
            if (!result.Succeeded)
            {
                // Past the validation above, the only failures left are a uniqueness race and
                // Identity's AllowedUserNameCharacters rule — and answering either with a 400
                // would leak existence. So: same 204, and a log line (error CODES only, never the
                // address) so a legitimately-unusable address is still diagnosable from the server.
                loggerFactory.CreateLogger("Wend.Api.AuthEndpoints")
                    .LogWarning("Registration rejected after validation: {Errors}",
                        string.Join("; ", result.Errors.Select(e => e.Code)));
                return Results.NoContent();
            }

            await SendConfirmationAsync(candidate, users, email, http, publicBaseUrl);
            return Results.NoContent();
        });

        // POST, not GET, even though this arrives from an emailed link. Corporate mail scanners and
        // link-preview bots follow GET links automatically, so a GET that confirms would be fired by
        // a robot before the human ever clicked — and could confirm an address nobody opened. The
        // link therefore points at the SPA shell, which posts the code back from the browser.
        group.MapPost("/verify", async (VerifyRequest req, UserManager<WendUser> users,
            AccountWrites accounts) =>
        {
            if (req.UserId is not { Length: > 0 } id) return Results.BadRequest();
            if (await users.FindByIdAsync(id) is not { } user) return Results.BadRequest();

            // Identity's data-protector tokens are time-limited and stamp-bound, NOT single-use.
            // This check is what makes a replayed link resolve to "already verified" rather than
            // silently re-confirming — the user-visible single-use guarantee.
            if (user.EmailConfirmed) return Results.Conflict();

            string token;
            try
            {
                token = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(req.Code ?? ""));
            }
            catch (FormatException)
            {
                return Results.BadRequest();
            }

            // Checked again on every try, because the same link can be used twice at once.
            var result = await accounts.RetryAsync(user, async () => user.EmailConfirmed
                ? AlreadyVerified
                : await users.ConfirmEmailAsync(user, token));
            if (result == AlreadyVerified) return Results.Conflict();
            return result.Succeeded ? Results.NoContent() : Results.BadRequest();
        });

        // Every branch — unconfirmed, confirmed, unknown, malformed — falls out of the same 204.
        // Note there is no `return BadRequest` for a bad address: telling the caller their input
        // was malformed is fine, but it is not worth a second response shape on an endpoint whose
        // whole job is to look identical from outside.
        group.MapPost("/resend-verification", async (ResendRequest req, UserManager<WendUser> users,
            IAuthEmailSender email, HttpRequest http) =>
        {
            var address = req.Email?.Trim() ?? "";
            if (address.Length is > 0 and <= MaxEmailLength &&
                await users.FindByEmailAsync(address) is { EmailConfirmed: false } user)
            {
                await SendConfirmationAsync(user, users, email, http, publicBaseUrl);
            }

            return Results.NoContent();
        });

        // Anonymous, and one response for every input — unknown, malformed, unconfirmed and
        // confirmed alike. No 400 branch, for the same reason resend-verification has none: telling
        // a caller their address is malformed is harmless, but a second response shape on an
        // endpoint whose whole job is looking identical from outside is a liability nobody needs.
        group.MapPost("/forgot-password", async (ForgotPasswordRequest req,
            UserManager<WendUser> users, IAuthEmailSender email, HttpRequest http) =>
        {
            var address = req.Email?.Trim() ?? "";
            if (address.Length is 0 or > MaxEmailLength) return Results.NoContent();

            if (await users.FindByEmailAsync(address) is { } user)
            {
                if (!user.EmailConfirmed)
                {
                    // A reset would succeed and leave them unable to log in anyway, with the
                    // enumeration rules forbidding any explanation. Send the mail that unblocks
                    // them instead. No reset token is minted for an unconfirmed account, ever.
                    await SendConfirmationAsync(user, users, email, http, publicBaseUrl);
                }
                else
                {
                    // Locked out falls through here on purpose: a reset is how a locked-out owner
                    // gets back in.
                    var link = await BuildResetLinkAsync(user, users, http, publicBaseUrl);
                    await email.SendPasswordResetAsync(user.Email!, link);
                }
            }

            return Results.NoContent();
        });

        // Anonymous. 204, or 400 saying which of the two things went wrong. Neither code mentions
        // an account, so this is not an enumeration surface — it exists because a single 400 for
        // both cases produces a screen that says "this link has expired" when the link is fine and
        // the password was eleven characters.
        group.MapPost("/reset-password", async (ResetPasswordRequest req,
            UserManager<WendUser> users, AccountWrites accounts, ILoggerFactory loggerFactory) =>
        {
            var password = req.Password ?? "";

            // Policy first, before any lookup or token work. It depends only on the caller's own
            // input, and checking it here is what lets the screen name the real problem. (A future
            // custom validator that reads the user would have to move below the lookup; none does.)
            var candidate = new WendUser
            {
                UserName = "policy@example.invalid",
                Email = "policy@example.invalid",
            };
            foreach (var validator in users.PasswordValidators)
            {
                if (!(await validator.ValidateAsync(users, candidate, password)).Succeeded)
                    return Results.BadRequest(new { error = "password" });
            }

            if (req.UserId is not { Length: > 0 } id) return Results.BadRequest(new { error = "token" });
            if (await users.FindByIdAsync(id) is not { } user) return Results.BadRequest(new { error = "token" });

            string token;
            try
            {
                token = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(req.Code ?? ""));
            }
            catch (FormatException)
            {
                return Results.BadRequest(new { error = "token" });
            }

            // Rotates the security stamp, which is what evicts every live cookie for this user on
            // its next request — SecurityStampValidator runs at TimeSpan.Zero — and kills every
            // outstanding reset token bound to the old stamp. Nothing here says so out loud; the
            // tests are the documentation.
            var reset = await accounts.RetryAsync(user,
                () => users.ResetPasswordAsync(user, token, password));
            if (!reset.Succeeded)
                return Results.BadRequest(new { error = "token" });

            // Both, not one: LockoutEnd and AccessFailedCount are separate columns.
            var lockoutCleared = await accounts.RetryAsync(user,
                () => users.SetLockoutEndDateAsync(user, null));
            var countCleared = await accounts.RetryAsync(user,
                () => users.ResetAccessFailedCountAsync(user));
            if (!lockoutCleared.Succeeded || !countCleared.Succeeded)
            {
                // Still 204: the password genuinely changed, and sending the user round the loop
                // again would not fix a lockout row. Error CODES only, never the address.
                loggerFactory.CreateLogger("Wend.Api.AuthEndpoints")
                    .LogWarning("Password reset succeeded but the lockout was not cleared: {Errors}",
                        string.Join("; ", lockoutCleared.Errors.Concat(countCleared.Errors)
                            .Select(e => e.Code)));
            }

            return Results.NoContent();
        });

        // Authenticated, and the first endpoint in this group that can afford to say what went
        // wrong: the caller has already proved who they are, so there is no account existence left
        // to leak. One code blames the new password, the other the current one.
        group.MapPost("/change-password", async (ChangePasswordRequest req,
            UserManager<WendUser> users, SignInManager<WendUser> signIn, AccountWrites accounts,
            ClaimsPrincipal principal, ILoggerFactory loggerFactory) =>
        {
            var newPassword = req.NewPassword ?? "";

            // A live cookie whose account no longer exists. Ordinary once Plan 7 ships.
            // GetUserAsync returns null rather than throwing (verified against release/10.0), so
            // this is a 401 and not a 500.
            if (await users.GetUserAsync(principal) is not { } user) return Results.Unauthorized();

            // Policy on the NEW password, before the current one is checked and before any lockout
            // accounting can fire. The ordering is the reverse of /reset-password's on purpose:
            // that endpoint is anonymous and validates before the lookup so an early 400 cannot
            // become an existence oracle. Here the caller is already known, so the user is resolved
            // first and the validators are handed the REAL user, which is what a future policy
            // like "your password may not contain your email address" would need.
            // AuthChangePasswordTests guards this: a weak new password must not cost an attempt at
            // the current one. Do not reorder.
            foreach (var validator in users.PasswordValidators)
            {
                if (!(await validator.ValidateAsync(users, user, newPassword)).Succeeded)
                    return Results.BadRequest(new { error = "password" });
            }

            // A locked account is locked for this too. Without it, lockout is trivially sidestepped
            // by anyone holding a session: they stop guessing at /login and start guessing here.
            // Five attempts is the same budget login allows, applied to the same secret, because a
            // correct guess converts a session that dies on its own into a permanent takeover.
            // ChangePasswordAsync does no lockout bookkeeping of its own (verified against
            // release/10.0).
            if (!await accounts.StartAttemptAsync(user)) return Results.Unauthorized();

            var current = req.CurrentPassword ?? "";
            if (!await users.CheckPasswordAsync(user, current))
                return Results.BadRequest(new { error = "current" });

            // BEFORE the change, although ChangePasswordAsync then checks the password a second
            // time. After it, a database error here would report a change that went through as failed.
            await accounts.ClearAttemptsAsync(user);

            var changed = await accounts.RetryAsync(user,
                () => users.ChangePasswordAsync(user, current, newPassword));
            if (!changed.Succeeded)
            {
                return AccountWrites.LostToAnotherWrite(changed)
                    ? Results.Conflict()
                    : Results.BadRequest(new { error = "current" });
            }

            // AFTER the change, so the rotated stamp lands in the reissued cookie. The password
            // write rotates the security stamp, and at ValidationInterval.Zero that refuses every
            // live cookie for this user on its next request, including the browser that just
            // submitted the form. Every OTHER session dying is the point; this one dying is a bug
            // the user experiences as being logged out for changing their password.
            //
            // RefreshSignInAsync returns no result, so the only failure it can report is an
            // exception. Under the Test auth scheme it finds no application cookie and is a silent
            // no-op, which is why the assertion that this works lives in RealCookieAccountTests.
            try
            {
                await signIn.RefreshSignInAsync(user);
            }
            catch (Exception ex)
            {
                // Still 204: the password genuinely changed, and telling the user otherwise would
                // send them round the loop for nothing. The degraded outcome is that their next
                // request 401s and they sign in again with the new password, which works. Same rule
                // /reset-password applies to a failed lockout clear. Type name only, never a
            // message: an exception message can carry data.
                loggerFactory.CreateLogger("Wend.Api.AuthEndpoints")
                    .LogWarning("Password changed but the session was not refreshed: {Error}",
                        ex.GetType().Name);
            }

            return Results.NoContent();
        }).RequireAuthorization();

        // Authenticated. One 204 covers four different outcomes: free, held by another account as
        // an email, held by another account as a user name, and held by the caller themselves in
        // the half-changed state, because an authenticated endpoint that names which addresses
        // exist is a user-table oracle with a login in front of it. The one 400 with a code names a
        // property of the caller's OWN account, which they already know.
        group.MapPost("/change-email", async (ChangeEmailRequest req, UserManager<WendUser> users,
            IAuthEmailSender email, HttpRequest http, ClaimsPrincipal principal) =>
        {
            var address = req.NewEmail?.Trim() ?? "";

            // Input-only checks first, per the standing rule: refusing malformed input is safe, but
            // it must happen BEFORE any existence lookup or the 400 becomes an oracle. The bare 400
            // carries no code deliberately. The screen validates format client-side, so reaching
            // it means a caller bypassing the form.
            if (address.Length is 0 or > MaxEmailLength) return Results.BadRequest();
            if (!new EmailAddressAttribute().IsValid(address)) return Results.BadRequest();

            // Wend keeps UserName equal to Email, and /confirm-email-change writes it with
            // SetUserNameAsync, which refuses any character outside AllowedUserNameCharacters
            // (empty means anything goes, as in Identity's own validator). EmailAddressAttribute is
            // far more permissive (o'brien@ and føssum@ both pass it), so an address like that
            // would mint a link that commits Email at confirm time and then fails on UserName,
            // leaving a half-changed account. Refuse it here, on input alone, so it is not an oracle.
            var allowed = users.Options.User.AllowedUserNameCharacters;
            if (!string.IsNullOrEmpty(allowed) && address.Any(c => !allowed.Contains(c)))
                return Results.BadRequest();

            if (await users.GetUserAsync(principal) is not { } user) return Results.Unauthorized();

            // Normalised, not a raw string compare: "MALIN@example.test" is the address they have.
            // Naming this leaks nothing: the caller is authenticated and already knows their own
            // address. A silent 204 here would promise an inbox that never receives anything.
            if (string.Equals(users.NormalizeEmail(address), user.NormalizedEmail,
                    StringComparison.Ordinal))
                return Results.BadRequest(new { error = "same" });

            // BOTH lookups. An address can be occupied as a UserName while free as an Email. That
            // is exactly the desync SetUserNameAsync exists to prevent, and minting a token for
            // one of those would produce a confirmation link that fails at confirm time, sent to a
            // real inbox.
            //
            // Self is excluded, and self is reachable: in the half-changed state Email is the new
            // address while UserName is still the old one, so FindByNameAsync(old) returns the
            // caller. Excluding self lets them re-request their old address and repair it; not
            // excluding it hands them a silent 204 forever, on the one address they most want back.
            var byEmail = await users.FindByEmailAsync(address);
            var byName = await users.FindByNameAsync(address);
            if ((byEmail is not null && byEmail.Id != user.Id)
                || (byName is not null && byName.Id != user.Id))
            {
                return Results.NoContent();
            }

            // Nothing is written. The account keeps its old address until the link is clicked, so
            // an abandoned request leaves no state to clean up and no pending-change indicator to
            // render. That trade is accepted by putting the pending address in the query string.
            var link = await BuildChangeEmailLinkAsync(user, address, users, http, publicBaseUrl);
            await email.SendEmailChangeConfirmationAsync(address, link);

            return Results.NoContent();
        }).RequireAuthorization();

        // POST, not GET, even though this arrives from an emailed link. The same reasoning /verify
        // carries, and it bites harder here. Corporate mail scanners and link-preview bots follow
        // GET links automatically, so a GET that applied the change would be fired by a robot
        // before the human ever clicked, silently repointing an account's login identity. The
        // emailed link therefore points at the SPA shell, and the screen POSTs the values back.
        //
        // Anonymous, like /verify and /reset-password: the link lands in a mailbox the user may
        // open in a different browser, possession of a token bound to (user, new address, stamp) is
        // the proof, and the change completes even if the session expired in the meantime.
        group.MapPost("/confirm-email-change", async (ConfirmEmailChangeRequest req,
            UserManager<WendUser> users, AccountWrites accounts, IAuthEmailSender email,
            HttpResponse response, ILoggerFactory loggerFactory) =>
        {
            if (req.UserId is not { Length: > 0 } id)
                return Results.BadRequest(new { error = "token" });
            if (await users.FindByIdAsync(id) is not { } user)
                return Results.BadRequest(new { error = "token" });

            var newEmail = req.NewEmail?.Trim() ?? "";
            // Captured BEFORE the write, because the notice has to name the address that is losing
            // the account and `user` is mutated in place two lines further down.
            var oldEmail = user.Email!;

            string token;
            try
            {
                token = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(req.Code ?? ""));
            }
            catch (FormatException)
            {
                return Results.BadRequest(new { error = "token" });
            }

            // Verifies the token, writes Email and EmailConfirmed, rotates the security stamp, then
            // runs UserValidator through UpdateUserAsync, which is where the parent spec's
            // "uniqueness re-checked at confirm time" actually happens. All verified against
            // release/10.0. It does NOT touch UserName; that is the next call's whole reason.
            var changed = await accounts.RetryAsync(user,
                () => users.ChangeEmailAsync(user, newEmail, token));
            if (!changed.Succeeded)
            {
                // Two codes, not one. A dead token means "get a new link"; a taken address means
                // "pick a different address". Collapsing them produces a screen that says the link
                // expired when the link was fine and somebody took the address four minutes ago.
                return changed.Errors.Any(e => e.Code == "DuplicateEmail")
                    ? Results.Conflict(new { error = "taken" })
                    : Results.BadRequest(new { error = "token" });
            }

            // The plan's correctness requirement, not tidiness. Wend sets UserName = Email at
            // registration and ChangeEmailAsync leaves UserName holding the OLD address forever.
            // Login keeps working because it resolves through NormalizedEmail, so the bug hides from
            // every test that only signs in. But RequireUniqueEmail switches on UserValidator's
            // UserName uniqueness check too, so the abandoned address stays occupied, and the next
            // registration to it fails DuplicateUserName, which /register answers with 204 and a
            // log line. Silent, delayed, and it lands on a stranger.
            //
            // This call rotates the security stamp a second time (verified), which is harmless:
            // every session died at the first rotation.
            var renamed = await accounts.RetryAsync(user,
                () => users.SetUserNameAsync(user, newEmail));
            if (!renamed.Succeeded)
            {
                // The narrowest path in the plan, and it still needs its branch: /change-email
                // checks both lookups, and rejects characters UserName cannot hold, precisely so
            // an address acceptable as an Email is acceptable as a UserName, so what is left
                // is a genuine race between two confirmations. The account is now half-changed,
                // which is the state this endpoint exists to prevent, so it must not report
                // success. It answers "taken", not "token": the link was fine and somebody else
                // got the address first. A retry with the same link then fails the token check,
                // because the stamp already rotated. Error CODES only.
                loggerFactory.CreateLogger("Wend.Api.AuthEndpoints")
                    .LogWarning("Email changed but the user name was not: {Errors}",
                        string.Join("; ", renamed.Errors.Select(e => e.Code)));
                return Results.Conflict(new { error = "taken" });
            }

            // Off the response path, like login's nudge. Success only: a notice on a failed attempt
            // would be an email bomb an attacker aims at the victim, from the victim's own account.
            response.OnCompleted(async () =>
                await email.SendEmailChangedNoticeAsync(oldEmail, newEmail));

            // The only endpoint in /api/auth/* that returns a body, and it earns it. The success
            // screen has to name the new address. The only other sources are the query string
            // (a caller-controlled value on an anonymous page, which is the reflected-XSS shape the
            // frontend rule forbids) and nothing at all, which leaves the user trusting that what
            // they typed ten minutes ago is what landed. Read off the user AFTER both writes.
            //
            // No RefreshSignInAsync, and there must not be one: this request is anonymous and may
            // be arriving from a different browser than the one holding the session, so "refresh
            // the acting session" has no meaning here. Every live session is refused on its next
            // request and the user signs in with the new address.
            return Results.Ok(new { email = user.Email });
        });

        // Anonymous, like most of this group. The authenticated exceptions are /me, /logout,
        // /change-password and /change-email. Every failure below answers with the same empty
        // 401: unknown address, wrong password, unconfirmed account and locked-out account
        // alike. A response that distinguishes them enumerates the user table.
        group.MapPost("/login", async (LoginRequest req, SignInManager<WendUser> signIn,
            UserManager<WendUser> users, IPasswordHasher<WendUser> hasher, AccountWrites accounts,
            IAuthEmailSender email, HttpRequest http, HttpResponse response) =>
        {
            var address = req.Email?.Trim() ?? "";
            var password = req.Password ?? "";

            // An unknown address goes through the same steps as a locked account: DummyUser has no
            // row, so its attempt is refused.
            var user = await users.FindByEmailAsync(address) ?? DummyUser;
            if (!await accounts.StartAttemptAsync(user))
            {
                // Unknown or locked. Do the work anyway, then answer as everyone else does.
                hasher.VerifyHashedPassword(DummyUser, DummyPasswordHash, password);
                return Results.Unauthorized();
            }

            // UserManager's check only compares the password. SignInManager's versions keep their
            // own failure count, and refuse an unconfirmed account before looking at the password.
            if (!await users.CheckPasswordAsync(user, password)) return Results.Unauthorized();

            await accounts.ClearAttemptsAsync(user);

            if (!await signIn.CanSignInAsync(user))
            {
                // The right password on an unconfirmed account. Build the link now, because it needs
                // the scoped UserManager, but send it AFTER the response. Awaiting a transactional
                // provider inline would make this branch measurably slower than every other
                // outcome, which is the timing oracle this endpoint exists to avoid.
                var link = await BuildConfirmationLinkAsync(user, users, http, publicBaseUrl);
                response.OnCompleted(async () =>
                    await email.SendEmailConfirmationAsync(user.Email!, link));
                return Results.Unauthorized();
            }

            // isPersistent decides whether the cookie carries an Expires date and so survives closing
            // the browser, or none at all, in which case it dies with the session. It does NOT change
            // how long the ticket is valid: ExpireTimeSpan bounds both at seven sliding days.
            //
            // The claim is the one PasswordSignInAsync adds. Unlike that method, this one does not
            // ask for a second factor, so adding two-factor sign-in means adding that step here.
            await signIn.SignInWithClaimsAsync(user, isPersistent: req.RememberMe,
                [new Claim("amr", "pwd")]);
            return Results.NoContent();
        });

        // The SPA's boot check. Its 401 is an ordinary expected answer — the signal to mount the
        // login screen — not a failure to report to the user.
        group.MapGet("/me", async (UserManager<WendUser> users, ClaimsPrincipal principal) =>
            await users.GetUserAsync(principal) is { } user
                ? Results.Ok(new { displayName = user.DisplayName, email = user.Email })
                : Results.Unauthorized())
            .RequireAuthorization();

        group.MapPost("/logout", async (SignInManager<WendUser> signIn) =>
        {
            await signIn.SignOutAsync();
            return Results.NoContent();
        }).RequireAuthorization();

        return group;
    }

    /// <summary>
    /// Mints a confirmation token and builds the link to the SPA's /verify screen. The token is
    /// Base64Url-encoded because Identity's raw token is not URL-safe.
    ///
    /// The origin comes from configuration, NOT from the request. Building it from http.Host would
    /// mean an attacker who can set the Host header gets Wend to email a victim a genuine-looking
    /// link pointing at the attacker's server — handing over a live confirmation token. Development
    /// falls back to the request host because there is no configured origin on localhost.
    /// </summary>
    private static async Task<string> BuildConfirmationLinkAsync(WendUser user,
        UserManager<WendUser> users, HttpRequest http, string? publicBaseUrl)
    {
        var token = await users.GenerateEmailConfirmationTokenAsync(user);
        var code = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));
        var origin = publicBaseUrl?.TrimEnd('/') ?? $"{http.Scheme}://{http.Host}";
        return $"{origin}/verify" +
               $"?userId={Uri.EscapeDataString(user.Id)}&code={Uri.EscapeDataString(code)}";
    }

    /// <summary>
    /// Mints a password-reset token and builds the link to the SPA's /reset-password screen. Same
    /// Base64Url encoding and the same configured origin as the confirmation link: building it from
    /// http.Host would let an attacker who can set that header get Wend to email a victim a
    /// genuine-looking link pointing at the attacker's server, carrying a live reset token.
    /// </summary>
    private static async Task<string> BuildResetLinkAsync(WendUser user,
        UserManager<WendUser> users, HttpRequest http, string? publicBaseUrl)
    {
        var token = await users.GeneratePasswordResetTokenAsync(user);
        var code = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));
        var origin = publicBaseUrl?.TrimEnd('/') ?? $"{http.Scheme}://{http.Host}";
        return $"{origin}/reset-password" +
               $"?userId={Uri.EscapeDataString(user.Id)}&code={Uri.EscapeDataString(code)}";
    }

    /// <summary>
    /// Mints a change-email token and builds the link to the SPA's /confirm-email-change screen.
    /// The token is bound to (user, new address, security stamp), so the address has to travel with
    /// it. That is why this link carries a third parameter the other two do not.
    ///
    /// Same configured origin as the other two, and it matters more here: a link that repoints an
    /// account's login identity is worth as much to an attacker as a reset link, so building the
    /// origin from http.Host would let anyone who can set that header have Wend email a victim a
    /// genuine-looking link pointing at their own server.
    /// </summary>
    private static async Task<string> BuildChangeEmailLinkAsync(WendUser user, string newEmail,
        UserManager<WendUser> users, HttpRequest http, string? publicBaseUrl)
    {
        var token = await users.GenerateChangeEmailTokenAsync(user, newEmail);
        var code = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));
        var origin = publicBaseUrl?.TrimEnd('/') ?? $"{http.Scheme}://{http.Host}";
        return $"{origin}/confirm-email-change" +
               $"?userId={Uri.EscapeDataString(user.Id)}" +
               $"&newEmail={Uri.EscapeDataString(newEmail)}" +
               $"&code={Uri.EscapeDataString(code)}";
    }

    /// <summary>Builds the link and sends it. Used by register and resend, which have no timing
    /// commitment to keep — register's side channel is Plan 8's, recorded in the backlog.</summary>
    private static async Task SendConfirmationAsync(WendUser user, UserManager<WendUser> users,
        IAuthEmailSender email, HttpRequest http, string? publicBaseUrl)
    {
        var link = await BuildConfirmationLinkAsync(user, users, http, publicBaseUrl);
        await email.SendEmailConfirmationAsync(user.Email!, link);
    }
}

public record RegisterRequest(string Email, string Password, string DisplayName);

public record VerifyRequest(string UserId, string Code);

public record ResendRequest(string Email);

public record ChangeEmailRequest(string NewEmail);

public record ConfirmEmailChangeRequest(string UserId, string NewEmail, string Code);

// RememberMe defaults to false, so a client that omits it — every caller before this feature —
// still gets a session cookie that dies with the browser. Opting in has to be explicit.
public record LoginRequest(string Email, string Password, bool RememberMe = false);

public record ForgotPasswordRequest(string Email);

public record ResetPasswordRequest(string UserId, string Code, string Password);

public record ChangePasswordRequest(string CurrentPassword, string NewPassword);
