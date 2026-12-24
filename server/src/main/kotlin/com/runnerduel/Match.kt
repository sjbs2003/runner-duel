package com.runnerduel

/** Something that can receive messages: a WebSocket in the app, a list in the tests. */
fun interface Player {
    fun send(message: ServerMessage)
}

/**
 * One race between two players. Both run the same track at the same speed, so the
 * winner is whoever gets further. This stays fair even when messages arrive late.
 */
class Match(
    private val players: List<Player>,
    seed: Int,
    suits: Map<Player, String>,
    private val now: () -> Long,
) {
    private class Progress(var distance: Double = 0.0, var alive: Boolean = true, var heardAt: Long)

    private val startsAt = now() + COUNTDOWN_MS
    private val progress = players.associateWith { Progress(heardAt = startsAt) }
    var over = false
        private set

    init {
        players.forEach {
            it.send(ServerMessage.Start(seed, COUNTDOWN_MS, suits.getValue(it), suits.getValue(other(it))))
        }
    }

    fun update(from: Player, message: ClientMessage, crashed: Boolean) {
        val mine = progress[from] ?: return
        if (over || !mine.alive) return
        mine.heardAt = now()
        // A simple cheat check: nobody can be further than top speed allows.
        val limit = (now() - startsAt).coerceAtLeast(0) / 1000.0 * MAX_SPEED + SLACK_METRES
        mine.distance = message.distance.coerceIn(mine.distance, maxOf(mine.distance, limit))
        mine.alive = !crashed
        other(from).send(ServerMessage.Rival(mine.distance, message.x, message.y, message.sliding, mine.alive))
        judge()
    }

    private fun judge() {
        val (a, b) = players
        val first = progress.getValue(a)
        val second = progress.getValue(b)
        val winner = when {
            !first.alive && second.distance > first.distance -> b
            !second.alive && first.distance > second.distance -> a
            !first.alive && !second.alive -> null // same distance: a draw
            else -> return
        }
        finish(winner, "crash")
    }

    /** The player disconnected or left, so the other one wins. */
    fun forfeit(quitter: Player) {
        if (!over) finish(other(quitter), "left")
    }

    /** Ends the race for a player who has gone silent, for example by locking the phone. */
    fun checkSilence() {
        if (over) return
        players.firstOrNull { progress.getValue(it).run { alive && now() - heardAt > SILENCE_MS } }
            ?.let { forfeit(it) }
    }

    private fun finish(winner: Player?, reason: String) {
        over = true
        players.forEach {
            val outcome = when (winner) {
                null -> "draw"
                it -> "win"
                else -> "lose"
            }
            it.send(ServerMessage.Result(outcome, reason))
        }
    }

    private fun other(player: Player) = players.first { it !== player }

    companion object {
        const val COUNTDOWN_MS = 3000L
        const val SILENCE_MS = 5000L
        const val MAX_SPEED = 28.0 // keep in step with web/js/config.js
        const val SLACK_METRES = 20.0
    }
}
