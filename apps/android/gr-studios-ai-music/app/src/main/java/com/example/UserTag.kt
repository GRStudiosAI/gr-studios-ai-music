package com.example

/** Render one tag prefix while leaving the shared account username unchanged. */
fun formatUserTag(value: String?): String {
    val name = value.orEmpty().trim().dropWhile { it == '@' || it.isWhitespace() }
    return if (name.isEmpty()) "" else "@$name"
}
