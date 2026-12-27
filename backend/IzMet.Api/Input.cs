using System.Globalization;
using System.Text.Json;

namespace IzMet.Api;

public enum FieldType { Text, Email, Int, Date, Password }

public sealed record Field(string Name, FieldType Type = FieldType.Text, bool Required = false);

/// <summary>JSON gövdesini alan tanımlarına göre doğrular.</summary>
public static class Input
{
    public static List<(string Name, object? Value)> Read(JsonElement body, params Field[] fields)
    {
        if (body.ValueKind != JsonValueKind.Object) throw new ApiException(400, "invalid_request");
        return fields.Select(field => (field.Name, Value(body, field))).ToList();
    }

    private static object? Value(JsonElement body, Field field)
    {
        var present = body.TryGetProperty(field.Name, out var element) && element.ValueKind != JsonValueKind.Null;
        var text = !present ? "" : element.ValueKind != JsonValueKind.String ? element.GetRawText()
            // Parolanın baş ve sonundaki boşluklar parolanın parçasıdır.
            : field.Type == FieldType.Password ? element.GetString()! : element.GetString()!.Trim();
        if (text.Length == 0)
            return field.Required ? throw new ApiException(422, "required", field.Name) : null;
        if (text.Length > 2000) throw new ApiException(422, "too_long", field.Name);

        return field.Type switch
        {
            FieldType.Int => int.TryParse(text, NumberStyles.Integer, CultureInfo.InvariantCulture, out var number)
                ? number : throw new ApiException(422, "invalid_value", field.Name),
            FieldType.Date => DateOnly.TryParseExact(text, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date)
                ? date : throw new ApiException(422, "invalid_value", field.Name),
            FieldType.Email => text.Contains('@') && !text.Contains(' ')
                ? text : throw new ApiException(422, "invalid_value", field.Name),
            _ => text
        };
    }
}
