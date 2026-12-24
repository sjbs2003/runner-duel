package com.runnerduel

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs

class LobbyTest {
    private class Phone : Player {
        val inbox = mutableListOf<ServerMessage>()
        override fun send(message: ServerMessage) {
            inbox.add(message)
        }
        fun result() = inbox.filterIsInstance<ServerMessage.Result>().lastOrNull()?.outcome
        fun starts() = inbox.filterIsInstance<ServerMessage.Start>()
    }

    private var time = 0L
    private val lobby = Lobby({ time })
    private val one = Phone()
    private val two = Phone()

    private fun race() {
        lobby.handle(one, ClientMessage("create"))
        val code = assertIs<ServerMessage.Waiting>(one.inbox.last()).code
        lobby.handle(two, ClientMessage("join", code = code))
        time += 10_000
    }

    private fun run(phone: Phone, distance: Double) = lobby.handle(phone, ClientMessage("state", distance = distance))
    private fun crash(phone: Phone, distance: Double) = lobby.handle(phone, ClientMessage("crash", distance = distance))

    private fun pair(first: String, second: String) {
        lobby.handle(one, ClientMessage("quick", suit = first))
        lobby.handle(two, ClientMessage("quick", suit = second))
    }

    @Test fun `different choices are kept`() {
        pair("blue", "red")
        assertEquals("blue", one.starts().single().suit)
        assertEquals("red", two.starts().single().suit)
        assertEquals("red", one.starts().single().rivalSuit)
    }

    @Test fun `the same choice gives one player the other colour`() {
        pair("red", "red")
        val mine = one.starts().single()
        val theirs = two.starts().single()
        assertEquals(setOf("red", "blue"), setOf(mine.suit, theirs.suit))
        assertEquals(mine.rivalSuit, theirs.suit)
        assertEquals(theirs.rivalSuit, mine.suit)
    }

    @Test fun `both players get the same seed`() {
        race()
        assertEquals(one.starts().single().seed, two.starts().single().seed)
    }

    @Test fun `the one who runs further wins`() {
        race()
        crash(one, 50.0)
        assertEquals(null, one.result())
        run(two, 51.0)
        assertEquals("lose", one.result())
        assertEquals("win", two.result())
    }

    @Test fun `a late message does not steal the win`() {
        race()
        crash(one, 80.0)
        crash(two, 60.0)
        assertEquals("win", one.result())
    }

    @Test fun `equal distance is a draw`() {
        race()
        crash(one, 40.0)
        crash(two, 40.0)
        assertEquals("draw", two.result())
    }

    @Test fun `leaving hands the win to the rival`() {
        race()
        lobby.leave(one)
        assertEquals("win", two.result())
    }

    @Test fun `a silent player loses`() {
        race()
        time += 6_000
        run(two, 30.0)
        lobby.checkSilence()
        assertEquals("lose", one.result())
    }

    @Test fun `impossible distances are capped`() {
        race()
        run(one, 100_000.0)
        val seen = two.inbox.filterIsInstance<ServerMessage.Rival>().last().distance
        assertEquals(7 * Match.MAX_SPEED + Match.SLACK_METRES, seen)
    }

    @Test fun `quick match pairs two strangers`() {
        lobby.handle(one, ClientMessage("quick"))
        lobby.handle(two, ClientMessage("quick"))
        assertEquals(1, one.starts().size)
        assertEquals(1, two.starts().size)
    }

    @Test fun `rematch needs both players`() {
        race()
        crash(one, 10.0)
        run(two, 11.0)
        lobby.handle(one, ClientMessage("rematch"))
        assertEquals(1, two.starts().size)
        lobby.handle(two, ClientMessage("rematch"))
        assertEquals(2, two.starts().size)
    }
}
