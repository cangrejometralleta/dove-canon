package com.example.codec;

import com.fasterxml.jackson.core.JsonFactory;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.core.StreamReadFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CharsetDecoder;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// Json Is the only package that imports Jackson; it reads and writes plain Java values.
public final class Json {
    private static final JsonFactory FACTORY = JsonFactory.builder()
            .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
            .build();

    private static final ObjectMapper WRITER = new ObjectMapper(FACTORY);

    private Json() {}

    public static Map<String, Object> readObject(byte[] bytes) {
        Object value = readValue(bytes);
        if (!(value instanceof Map<?, ?> raw)) {
            throw new JsonException("expected a JSON object");
        }
        return castObject(raw);
    }

    public static List<Object> readArray(byte[] bytes) {
        Object value = readValue(bytes);
        if (!(value instanceof List<?> raw)) {
            throw new JsonException("expected a JSON array");
        }
        return castArray(raw);
    }

    public static Object readValue(byte[] bytes) {
        if (bytes == null || bytes.length == 0) {
            throw new JsonException("empty JSON input");
        }
        String text = decodeStrictUtf8(bytes);
        try (JsonParser parser = FACTORY.createParser(text)) {
            JsonToken first = parser.nextToken();
            if (first == null) {
                throw new JsonException("empty JSON input");
            }
            Object result = readToken(parser, first);
            if (parser.nextToken() != null) {
                throw new JsonException("trailing JSON content");
            }
            return result;
        } catch (JsonException ex) {
            throw ex;
        } catch (IOException ex) {
            throw new JsonException("invalid JSON", ex);
        }
    }

    public static byte[] writeBytes(Object value) {
        try {
            return WRITER.writeValueAsBytes(value);
        } catch (IOException ex) {
            throw new JsonException("failed to encode JSON", ex);
        }
    }

    public static String writeString(Object value) {
        return new String(writeBytes(value), StandardCharsets.UTF_8);
    }

    private static String decodeStrictUtf8(byte[] bytes) {
        CharsetDecoder decoder = StandardCharsets.UTF_8
                .newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT);
        try {
            return decoder.decode(ByteBuffer.wrap(bytes)).toString();
        } catch (CharacterCodingException ex) {
            throw new JsonException("invalid UTF-8", ex);
        }
    }

    private static Object readToken(JsonParser parser, JsonToken token) throws IOException {
        return switch (token) {
            case START_OBJECT -> readObjectNode(parser);
            case START_ARRAY -> readArrayNode(parser);
            case VALUE_STRING -> parser.getText();
            case VALUE_NUMBER_INT -> readInt64(parser);
            case VALUE_NUMBER_FLOAT -> parser.getDoubleValue();
            case VALUE_TRUE -> Boolean.TRUE;
            case VALUE_FALSE -> Boolean.FALSE;
            case VALUE_NULL -> null;
            default -> throw new JsonException("unexpected token: " + token);
        };
    }

    private static Map<String, Object> readObjectNode(JsonParser parser) throws IOException {
        Map<String, Object> map = new LinkedHashMap<>();
        while (true) {
            JsonToken next = parser.nextToken();
            if (next == JsonToken.END_OBJECT) {
                return map;
            }
            if (next != JsonToken.FIELD_NAME) {
                throw new JsonException("expected object field");
            }
            String key = parser.currentName();
            JsonToken valueToken = parser.nextToken();
            if (valueToken == null) {
                throw new JsonException("unexpected end of object");
            }
            map.put(key, readToken(parser, valueToken));
        }
    }

    private static List<Object> readArrayNode(JsonParser parser) throws IOException {
        List<Object> list = new ArrayList<>();
        while (true) {
            JsonToken next = parser.nextToken();
            if (next == JsonToken.END_ARRAY) {
                return list;
            }
            if (next == null) {
                throw new JsonException("unexpected end of array");
            }
            list.add(readToken(parser, next));
        }
    }

    private static Long readInt64(JsonParser parser) throws IOException {
        JsonParser.NumberType type = parser.getNumberType();
        if (type == JsonParser.NumberType.INT || type == JsonParser.NumberType.LONG) {
            return parser.getLongValue();
        }
        throw new JsonException("integer outside 64-bit signed range");
    }

    private static Map<String, Object> castObject(Map<?, ?> raw) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (Map.Entry<?, ?> entry : raw.entrySet()) {
            result.put((String) entry.getKey(), entry.getValue());
        }
        return result;
    }

    private static List<Object> castArray(List<?> raw) {
        return new ArrayList<>(raw);
    }
}
