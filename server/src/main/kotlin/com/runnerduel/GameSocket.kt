package com.runnerduel

import org.springframework.context.annotation.Configuration
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.web.socket.CloseStatus
import org.springframework.web.socket.TextMessage
import org.springframework.web.socket.WebSocketSession
import org.springframework.web.socket.config.annotation.EnableWebSocket
import org.springframework.web.socket.config.annotation.WebSocketConfigurer
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator
import org.springframework.web.socket.handler.TextWebSocketHandler
import tools.jackson.databind.json.JsonMapper
import tools.jackson.module.kotlin.readValue
import java.util.concurrent.ConcurrentHashMap

/** The only class that knows about WebSockets and JSON. */
@Component
class GameSocket(private val json: JsonMapper) : TextWebSocketHandler() {
    private val lobby = Lobby(System::currentTimeMillis)
    private val players = ConcurrentHashMap<String, Player>()

    override fun afterConnectionEstablished(session: WebSocketSession) {
        // Lets two threads send safely on one connection, and drops a stuck one.
        val safe = ConcurrentWebSocketSessionDecorator(session, 2000, 64 * 1024)
        players[session.id] = Player { message ->
            runCatching { if (safe.isOpen) safe.sendMessage(TextMessage(json.writeValueAsString(message))) }
        }
    }

    override fun handleTextMessage(session: WebSocketSession, message: TextMessage) {
        val player = players[session.id] ?: return
        val parsed = runCatching { json.readValue<ClientMessage>(message.payload) }.getOrNull() ?: return
        lobby.handle(player, parsed)
    }

    override fun afterConnectionClosed(session: WebSocketSession, status: CloseStatus) {
        players.remove(session.id)?.let(lobby::leave)
    }

    @Scheduled(fixedRate = 1000)
    fun checkSilence() = lobby.checkSilence()
}

@Configuration
@EnableWebSocket
class SocketConfig(private val socket: GameSocket) : WebSocketConfigurer {
    override fun registerWebSocketHandlers(registry: WebSocketHandlerRegistry) {
        registry.addHandler(socket, "/play")
    }
}
