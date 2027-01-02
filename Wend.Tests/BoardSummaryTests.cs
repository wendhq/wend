using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Wend.Core;

namespace Wend.Tests;

/// <summary>What the boards page shows about each board: counts, the next due date and a small picture.</summary>
public class BoardSummaryTests
{
    private SqliteConnection _connection = null!;
    private WendDbContext _db = null!;
    private EfBoardRepository _repo = null!;
    private string _ownerId = null!;
    private Board _board = null!;

    [SetUp]
    public async Task SetUp()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();
        _db = new WendDbContext(new DbContextOptionsBuilder<WendDbContext>().UseSqlite(_connection).Options);
        _db.Database.EnsureCreated();
        _repo = new EfBoardRepository(_db);
        _ownerId = await TestUsers.SeedAsync(_db);
        _board = await _repo.CreateBoardAsync("Website", _ownerId);
    }

    [TearDown]
    public void TearDown()
    {
        _db.Dispose();
        _connection.Dispose();
    }

    private async Task<List> AddListAsync(int position, params Card[] cards)
    {
        var list = new List { BoardId = _board.Id, Title = $"List {position}", Position = position, Cards = cards };
        _db.Lists.Add(list);
        await _db.SaveChangesAsync();
        return list;
    }

    private async Task<BoardSummary> SummaryAsync() => (await _repo.GetBoardSummariesAsync(_ownerId)).Single();

    [Test]
    public async Task A_board_without_lists_has_zero_counts_and_an_empty_picture()
    {
        var summary = await SummaryAsync();

        Assert.That((summary.Id, summary.Title), Is.EqualTo((_board.Id, "Website")));
        Assert.That((summary.ListCount, summary.CardCount, summary.NextDue), Is.EqualTo((0, 0, (DateOnly?)null)));
        Assert.That(summary.Lists, Is.Empty);
    }

    [Test]
    public async Task Lists_and_cards_come_in_board_order_with_done_cards_last()
    {
        await AddListAsync(1, new Card { Title = "12345", Position = 0 });
        await AddListAsync(0,
            new Card { Title = "1", Position = 0, CompletedAt = DateTime.UtcNow },
            new Card { Title = "123", Position = 2 },
            new Card { Title = "12", Position = 1 });

        var summary = await SummaryAsync();

        Assert.That(summary.Lists.Select(l => l.Cards.Select(c => c.TitleLength)),
            Is.EqualTo(new[] { new[] { 2, 3, 1 }, new[] { 5 } }));
        Assert.That(summary.Lists[0].Cards.Select(c => c.Done), Is.EqualTo(new[] { false, false, true }));
    }

    [Test]
    public async Task Next_due_is_the_earliest_date_on_a_card_that_is_not_done()
    {
        await AddListAsync(0,
            new Card { Title = "Done", DueDate = new DateOnly(2027, 1, 1), CompletedAt = DateTime.UtcNow },
            new Card { Title = "Later", DueDate = new DateOnly(2027, 1, 9) },
            new Card { Title = "No date" });
        await AddListAsync(1, new Card { Title = "Next", DueDate = new DateOnly(2027, 1, 4) });

        Assert.That((await SummaryAsync()).NextDue, Is.EqualTo(new DateOnly(2027, 1, 4)));
    }

    [Test]
    public async Task Deleted_cards_are_not_counted_drawn_or_due()
    {
        await AddListAsync(0,
            new Card { Title = "Gone", DueDate = new DateOnly(2027, 1, 1), DeletedAt = DateTime.UtcNow },
            new Card { Title = "Here" });

        var summary = await SummaryAsync();

        Assert.That((summary.CardCount, summary.NextDue), Is.EqualTo((1, (DateOnly?)null)));
        Assert.That(summary.Lists.Single().Cards, Has.Count.EqualTo(1));
    }

    [Test]
    public async Task A_card_carries_its_label_colours_in_the_boards_label_order()
    {
        var card = new Card { Title = "Card" };
        await AddListAsync(0, card);
        var first = new Label { BoardId = _board.Id, Name = "A", Colour = "rose" };
        var second = new Label { BoardId = _board.Id, Name = "B", Colour = "cyan" };
        _db.Labels.Add(first);
        await _db.SaveChangesAsync();
        _db.Labels.Add(second);
        await _db.SaveChangesAsync();
        _db.CardLabels.Add(new CardLabel { CardId = card.Id, LabelId = second.Id });
        _db.CardLabels.Add(new CardLabel { CardId = card.Id, LabelId = first.Id });
        await _db.SaveChangesAsync();

        Assert.That((await SummaryAsync()).Lists.Single().Cards.Single().LabelColours,
            Is.EqualTo(new[] { "rose", "cyan" }));
    }

    [Test]
    public async Task The_picture_is_capped_but_the_counts_are_not()
    {
        for (var i = 0; i < 7; i++)
            await AddListAsync(i, [.. Enumerable.Range(0, 9).Select(p => new Card { Title = "Card", Position = p })]);

        var summary = await SummaryAsync();

        Assert.That((summary.ListCount, summary.CardCount), Is.EqualTo((7, 63)));
        Assert.That(summary.Lists.Select(l => l.Cards.Count), Is.EqualTo(new[] { 6, 6, 6, 6, 6 }));
    }

    [Test]
    public async Task Another_users_boards_never_show_up_or_add_to_the_counts()
    {
        var otherId = await TestUsers.SeedAsync(_db);
        var theirs = await _repo.CreateBoardAsync("Theirs", otherId);
        _db.Lists.Add(new List { BoardId = theirs.Id, Title = "Secret", Cards = [new Card { Title = "Secret" }] });
        await AddListAsync(0, new Card { Title = "Mine" });

        var summary = await SummaryAsync();

        Assert.That((summary.Title, summary.ListCount, summary.CardCount), Is.EqualTo(("Website", 1, 1)));
    }
}
