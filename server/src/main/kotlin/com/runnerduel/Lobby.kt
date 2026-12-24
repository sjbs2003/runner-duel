package com.runnerduel

import kotlin.random.Random

/**
 * Puts players into pairs, by room code or quick match.
 * Every public function is synchronized: two phones can send at the same moment.
 */
class Lobby(private val now: () -> Long, private val random: Random = Random.Default) {
    private class Room(val code: String?, val players: MutableList<Player>) {
        var match: Match? = null
        val wantRematch = mutableSetOf<Player>()
    }

    private val rooms = mutableMapOf<Player, Room>()
    private val codes = mutableMapOf<String, Room>()
    private var quickRoom: Room? = null
    private val chosenSuits = mutableMapOf<Player, String>()

    @Synchronized
    fun handle(player: Player, message: ClientMessage) {
        if (message.type in setOf("create", "join", "quick")) {
            chosenSuits[player] = message.suit.takeIf { it in SUITS } ?: SUITS.first()
        }
        when (message.type) {
            "create" -> create(player)
            "join" -> join(player, message.code.orEmpty())
            "quick" -> quick(player)
            "state" -> rooms[player]?.match?.update(player, message, crashed = false)
            "crash" -> rooms[player]?.match?.update(player, message, crashed = true)
            "rematch" -> rematch(player)
            "leave" -> leave(player)
        }
    }

    @Synchronized
    fun leave(player: Player) {
        val room = rooms.remove(player) ?: return
        room.match?.forfeit(player)
        room.players.remove(player)
        room.players.forEach {
            rooms.remove(it)
            it.send(ServerMessage.Problem("Your rival left."))
        }
        room.code?.let(codes::remove)
        if (quickRoom === room) quickRoom = null
    }

    @Synchronized
    fun checkSilence() = rooms.values.toSet().forEach { it.match?.checkSilence() }

    private fun create(player: Player) {
        leave(player)
        var code: String
        do code = random.nextInt(1000, 10000).toString() while (code in codes)
        val room = Room(code, mutableListOf(player))
        rooms[player] = room
        codes[code] = room
        player.send(ServerMessage.Waiting(code))
    }

    private fun join(player: Player, code: String) {
        val room = codes[code]
        if (room == null || room.players.size != 1 || player in room.players) {
            player.send(ServerMessage.Problem("No open room with code $code."))
            return
        }
        leave(player)
        add(room, player)
    }

    private fun quick(player: Player) {
        leave(player)
        val open = quickRoom
        if (open == null) {
            val room = Room(null, mutableListOf(player))
            rooms[player] = room
            quickRoom = room
            player.send(ServerMessage.Waiting(null))
        } else {
            quickRoom = null
            add(open, player)
        }
    }

    private fun add(room: Room, player: Player) {
        room.players.add(player)
        rooms[player] = room
        start(room)
    }

    private fun rematch(player: Player) {
        val room = rooms[player] ?: return
        if (room.match?.over != true) return
        room.wantRematch.add(player)
        if (room.wantRematch.size == 2) start(room) else player.send(ServerMessage.Waiting(null))
    }

    private fun start(room: Room) {
        room.wantRematch.clear()
        val players = room.players.toList()
        room.match = Match(players, random.nextInt(1, 1_000_000_000), assignSuits(players), now)
    }

    /** Each player keeps their choice. If both chose the same, a coin toss decides who keeps it. */
    private fun assignSuits(players: List<Player>): Map<Player, String> {
        val (first, second) = players.shuffled(random)
        val kept = chosenSuits[first] ?: SUITS.first()
        val wanted = chosenSuits[second] ?: SUITS.first()
        val given = if (wanted != kept) wanted else SUITS.first { it != kept }
        return mapOf(first to kept, second to given)
    }

    private companion object {
        val SUITS = listOf("red", "blue")
    }
}
