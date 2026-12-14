package com.example.school;

// Rut Carries a normalized Chilean RUT that passed its modulo-eleven check digit.
public record Rut(String value) {
    private static final int MODULUS = 11;
    private static final int MIN_WEIGHT = 2;
    private static final int MAX_WEIGHT = 7;
    private static final int REMAINDER_ZERO = 11;
    private static final int REMAINDER_K = 10;

    public static Rut parse(String raw) {
        if (!looksValid(raw)) {
            throw Errors.RUT_IS_INVALID;
        }
        return new Rut(normalize(raw));
    }

    public static boolean looksValid(String raw) {
        if (raw == null) {
            return false;
        }
        int dash = raw.indexOf('-');
        if (dash <= 0 || dash != raw.length() - 2) {
            return false;
        }
        char checkChar = toLowerAscii(raw.charAt(dash + 1));
        if (!isAsciiDigit(checkChar) && checkChar != 'k') {
            return false;
        }
        int sum = computeWeightedSum(raw, dash);
        if (sum < 0) {
            return false;
        }
        return expectedCheckDigit(sum) == checkChar;
    }

    public static String normalize(String raw) {
        int last = raw.length() - 1;
        if (raw.charAt(last) == 'K') {
            return raw.substring(0, last) + 'k';
        }
        return raw;
    }

    private static int computeWeightedSum(String raw, int dash) {
        int sum = 0;
        int weight = MIN_WEIGHT;
        for (int i = dash - 1; i >= 0; i--) {
            char ch = raw.charAt(i);
            if (!isAsciiDigit(ch)) {
                return -1;
            }
            sum += (ch - '0') * weight;
            weight = weight == MAX_WEIGHT ? MIN_WEIGHT : weight + 1;
        }
        return sum;
    }

    private static char expectedCheckDigit(int sum) {
        int remainder = MODULUS - (sum % MODULUS);
        if (remainder == REMAINDER_ZERO) {
            return '0';
        }
        if (remainder == REMAINDER_K) {
            return 'k';
        }
        return (char) ('0' + remainder);
    }

    private static boolean isAsciiDigit(char ch) {
        return ch >= '0' && ch <= '9';
    }

    private static char toLowerAscii(char ch) {
        return ch == 'K' ? 'k' : ch;
    }
}
