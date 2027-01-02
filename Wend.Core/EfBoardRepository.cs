using Microsoft.EntityFrameworkCore;

namespace Wend.Core;

public class EfBoardRepository(WendDbContext db) : IBoardRepository
{
    // A tile has room for this much of a board.
    private const int PictureLists = 5;
    private const int PictureCards = 6;

    // The single place board ownership is expressed. Every query starts here, so a board belonging
    // to another user is simply absent — which is what makes the API answer 404 rather than 403.
    private IQueryable<Board> Owned(string ownerId) => db.Boards.Where(b => b.OwnerId == ownerId);

    public async Task<IReadOnlyList<Board>> GetBoardsAsync(string ownerId) =>
        await Owned(ownerId).OrderBy(b => b.Id).ToListAsync();

    // Four flat queries however many boards there are, with only the columns the picture needs.
    // deferred: reads a row per card the user has; cap the cards in SQL past ~5,000 cards per user
    public async Task<IReadOnlyList<BoardSummary>> GetBoardSummariesAsync(string ownerId)
    {
        var boards = await GetBoardsAsync(ownerId);
        var lists = (await db.Lists.Where(l => l.Board.OwnerId == ownerId)
                .OrderBy(l => l.Position)
                .Select(l => new { l.Id, l.BoardId }).ToListAsync())
            .ToLookup(l => l.BoardId);
        // Done cards last, as on the board. The query filter leaves deleted cards out.
        var cards = (await db.Cards.Where(c => c.List.Board.OwnerId == ownerId)
                .OrderBy(c => c.CompletedAt != null).ThenBy(c => c.Position)
                .Select(c => new { c.Id, c.ListId, c.Title.Length, c.DueDate, Done = c.CompletedAt != null })
                .ToListAsync())
            .ToLookup(c => c.ListId);
        var colours = (await (
                from cl in db.CardLabels
                join label in db.Labels on cl.LabelId equals label.Id
                where label.Board.OwnerId == ownerId
                orderby label.Id
                select new { cl.CardId, label.Colour }).ToListAsync())
            .ToLookup(c => c.CardId, c => c.Colour);

        return boards.Select(board =>
        {
            var boardLists = lists[board.Id].ToList();
            var boardCards = boardLists.SelectMany(l => cards[l.Id]).ToList();
            var picture = boardLists.Take(PictureLists).Select(l => new ListPicture(
                cards[l.Id].Take(PictureCards)
                    .Select(c => new CardPicture(c.Length, c.Done, colours[c.Id].ToList())).ToList()));
            return new BoardSummary(board.Id, board.Title, boardLists.Count, boardCards.Count,
                boardCards.Where(c => !c.Done).Min(c => c.DueDate), picture.ToList());
        }).ToList();
    }

    public async Task<Board> CreateBoardAsync(string title, string ownerId)
    {
        var board = new Board { Title = title, OwnerId = ownerId };
        db.Boards.Add(board);
        await db.SaveChangesAsync();
        return board;
    }

    // FindAsync cannot carry a predicate, so ownership forces FirstOrDefaultAsync here and below.
    public async Task<Board?> GetBoardAsync(int id, string ownerId) =>
        await Owned(ownerId).FirstOrDefaultAsync(b => b.Id == id);

    public async Task<bool> RenameBoardAsync(int id, string newTitle, string ownerId)
    {
        var board = await Owned(ownerId).FirstOrDefaultAsync(b => b.Id == id);
        if (board is null) return false;
        board.Title = newTitle;
        await db.SaveChangesAsync();
        return true;
    }

    public async Task<bool> DeleteBoardAsync(int id, string ownerId)
    {
        var board = await Owned(ownerId).FirstOrDefaultAsync(b => b.Id == id);
        if (board is null) return false;
        db.Boards.Remove(board);
        await db.SaveChangesAsync();
        return true;
    }
}
