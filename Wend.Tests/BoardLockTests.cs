using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Wend.Core;

namespace Wend.Tests;

/// <summary>
/// Every write that depends on the board's current order, or on which labels a card has, must lock
/// the board before it reads anything. A read that comes first can be out of date by the time the
/// lock is held.
/// </summary>
public class BoardLockTests
{
    private readonly List<string> _commands = [];
    private SqliteConnection _connection = null!;
    private WendDbContext _db = null!;

    [SetUp]
    public void SetUp()
    {
        // In-memory SQLite lives only as long as the connection is open.
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();
        var options = new DbContextOptionsBuilder<WendDbContext>()
            .UseSqlite(_connection)
            .LogTo(_commands.Add, [RelationalEventId.CommandExecuting])
            .Options;
        _db = new WendDbContext(options);
        _db.Database.EnsureCreated();
    }

    [TearDown]
    public void TearDown()
    {
        _db.Dispose();
        _connection.Dispose();
    }

    [TestCaseSource(nameof(Writes))]
    public async Task Locks_the_board_before_anything_else(Func<Seeded, Task> write)
    {
        var seeded = await SeedAsync();
        _commands.Clear();

        await write(seeded);

        Assert.That(_commands, Has.Count.GreaterThan(1), "the write itself should follow the lock");
        Assert.That(_commands[0], Does.Contain("UPDATE \"Boards\""));
    }

    private static IEnumerable<TestCaseData> Writes()
    {
        yield return Write("create list", s => s.Lists.CreateListAsync(s.BoardId, "New", s.OwnerId));
        yield return Write("move list", s => s.Lists.MoveListAsync(s.ListId, 1, s.OwnerId));
        yield return Write("delete list", s => s.Lists.DeleteListAsync(s.ListId, s.OwnerId));
        yield return Write("create card", s => s.Cards.CreateCardAsync(s.ListId, "New", s.OwnerId));
        yield return Write("move card", s => s.Cards.MoveCardAsync(s.CardId, s.OtherListId, 0, s.OwnerId));
        yield return Write("delete card", s => s.Cards.DeleteCardAsync(s.CardId, s.OwnerId));
        yield return Write("restore card", s => s.Cards.RestoreCardAsync(s.DeletedCardId, s.OwnerId));
        yield return Write("add item", s => s.Items.AddItemAsync(s.CardId, "New", s.OwnerId));
        yield return Write("move item", s => s.Items.MoveItemAsync(s.ItemId, 1, s.OwnerId));
        yield return Write("delete item", s => s.Items.DeleteItemAsync(s.ItemId, s.OwnerId));
        yield return Write("restore item", s => s.Items.RestoreItemAsync(s.DeletedItemId, s.OwnerId));
        yield return Write("attach label", s => s.Labels.AttachAsync(s.CardId, s.LabelId, s.OwnerId));
        yield return Write("detach label", s => s.Labels.DetachAsync(s.CardId, s.AttachedLabelId, s.OwnerId));
    }

    private static TestCaseData Write(string name, Func<Seeded, Task> write) =>
        new TestCaseData(write).SetArgDisplayNames(name);

    private async Task<Seeded> SeedAsync()
    {
        var ownerId = await TestUsers.SeedAsync(_db);
        var lists = new EfListRepository(_db);
        var cards = new EfCardRepository(_db);
        var items = new EfChecklistItemRepository(_db);
        var labels = new EfLabelRepository(_db);

        var board = await new EfBoardRepository(_db).CreateBoardAsync("Board", ownerId);
        var list = await lists.CreateListAsync(board.Id, "List", ownerId);
        var otherList = await lists.CreateListAsync(board.Id, "Other", ownerId);
        var card = await cards.CreateCardAsync(list.Id, "Card", ownerId);
        var deletedCard = await cards.CreateCardAsync(list.Id, "Deleted", ownerId);
        await cards.DeleteCardAsync(deletedCard.Id, ownerId);
        var item = await items.AddItemAsync(card.Id, "Item", ownerId);
        var deletedItem = await items.AddItemAsync(card.Id, "Deleted", ownerId);
        await items.DeleteItemAsync(deletedItem.Id, ownerId);
        var label = await labels.CreateLabelAsync(board.Id, "Label", "mint", ownerId);
        var attachedLabel = await labels.CreateLabelAsync(board.Id, "Attached", "mint", ownerId);
        await labels.AttachAsync(card.Id, attachedLabel.Id, ownerId);

        _db.ChangeTracker.Clear(); // start each write from the database, as a new HTTP request would
        return new Seeded(lists, cards, items, labels, ownerId, board.Id, list.Id, otherList.Id,
            card.Id, deletedCard.Id, item.Id, deletedItem.Id, label.Id, attachedLabel.Id);
    }

    public sealed record Seeded(
        EfListRepository Lists, EfCardRepository Cards, EfChecklistItemRepository Items,
        EfLabelRepository Labels, string OwnerId, int BoardId, int ListId, int OtherListId,
        int CardId, int DeletedCardId, int ItemId, int DeletedItemId, int LabelId, int AttachedLabelId);
}
