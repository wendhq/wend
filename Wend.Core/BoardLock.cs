using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Wend.Core;

/// <summary>Lets one write at a time change a board's order or its card labels.</summary>
public static class BoardLock
{
    /// <summary>
    /// Opens a transaction and locks the board in it. Other writes to the same board wait here until
    /// the transaction ends, and then read what it saved. The caller commits; disposing without a
    /// commit undoes the write. Null means the board does not exist or is not this owner's.
    ///
    /// <paramref name="boardId"/> is a query, so that the caller does not load the list, card or item
    /// to find its board. EF keeps the copy it loads first, and one from before the lock can be out
    /// of date.
    /// </summary>
    public static async Task<IDbContextTransaction?> LockBoardAsync(this WendDbContext db,
        IQueryable<int> boardId, string ownerId)
    {
        var transaction = await db.Database.BeginTransactionAsync();

        // Setting the title to itself changes nothing, but an UPDATE locks the row. SELECT ... FOR
        // UPDATE would too, but the repository tests run on SQLite, which does not have it.
        var locked = await db.Boards
            .Where(b => b.OwnerId == ownerId && boardId.Contains(b.Id))
            .ExecuteUpdateAsync(set => set.SetProperty(b => b.Title, b => b.Title));
        if (locked == 1) return transaction;

        await transaction.DisposeAsync();
        return null;
    }
}
