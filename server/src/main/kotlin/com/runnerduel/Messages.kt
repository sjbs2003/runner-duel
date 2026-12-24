package com.runnerduel

/** What a phone sends. [type] is create, join, quick, state, crash, rematch or leave. */
data class ClientMessage(
    val type: String,
    val code: String? = null,
    val suit: String = "red",
    val distance: Double = 0.0,
    val x: Double = 1.0,
    val y: Double = 0.0,
    val sliding: Boolean = false,
)

/** What the server sends back. */
sealed class ServerMessage(val type: String) {
    data class Waiting(val code: String?) : ServerMessage("waiting")
    data class Start(val seed: Int, val countdownMs: Long, val suit: String, val rivalSuit: String) : ServerMessage("start")
    data class Rival(val distance: Double, val x: Double, val y: Double, val sliding: Boolean, val alive: Boolean) :
        ServerMessage("rival")
    data class Result(val outcome: String, val reason: String) : ServerMessage("result")
    data class Problem(val text: String) : ServerMessage("problem")
}
