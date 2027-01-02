namespace Wend.Core;

/// <summary>A board as the boards page shows it: counts, the next due date and a small picture.</summary>
public record BoardSummary(int Id, string Title, int ListCount, int CardCount, DateOnly? NextDue,
    IReadOnlyList<ListPicture> Lists);

/// <summary>One column in the picture.</summary>
public record ListPicture(IReadOnlyList<CardPicture> Cards);

/// <summary>One card in the picture. The length and not the title: the picture draws a line, not words.</summary>
public record CardPicture(int TitleLength, bool Done, IReadOnlyList<string> LabelColours);
