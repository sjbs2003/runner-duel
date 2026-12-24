package com.runnerduel

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.runApplication
import org.springframework.scheduling.annotation.EnableScheduling

@SpringBootApplication
@EnableScheduling
class RunnerDuelApplication

fun main(args: Array<String>) {
    runApplication<RunnerDuelApplication>(*args)
}
