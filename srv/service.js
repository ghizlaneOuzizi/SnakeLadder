const cds = require('@sap/cds')
module.exports = class GameService extends cds.ApplicationService {
  async init() {
    this.before('CREATE', 'GameSessions', async (req) => {
      console.log(req.data);
    });

    this.after('CREATE', 'GameSessions', async (data) => {
      console.log(data);
    });
    const { Players, BoardSquares } = this.entities

    this.on('startTurn', 'Players', async (req) => {
    })

    this.on('rollDice', 'Players', async (req) => {
      const player = await SELECT.one.from(Players).where({ ID: req.params[0].ID })
      if (!player) return req.error(404, 'Player not found')

      const roll = Math.ceil(Math.random() * 6)
      let newPosition = player.position + roll

      if (newPosition > 100) {
        await UPDATE(Players).set({ lastRoll: roll }).where({ ID: player.ID })
        const needed = 100 - player.position
        return req.reject(409, `Need exactly ${needed} to finish. Rolled ${roll}. No move.`)
      }

      const square = await SELECT.one.from(BoardSquares).where({ square: newPosition })
      let finalPosition = newPosition
      let event = null

      if (square?.ladderTo) {
        finalPosition = square.ladderTo
        event = { type: 'ladder', 'from': newPosition, 'to': finalPosition }
      } else if (square?.snakeTo) {
        finalPosition = square.snakeTo
        event = square.isDoubleHead
          ? { type: 'doubleSnake', 'from': newPosition, 'to': finalPosition }
          : { type: 'snake', 'from': newPosition, 'to': finalPosition }
      }

      await UPDATE(Players)
        .set({ position: finalPosition, 
               lastRoll: roll,
               prevPosition: player.position,
               lastEventType: event?.type ?? 'normal' })
        .where({ ID: player.ID })

      if (event) await this.emit('BoardEvent', { playerID: player.ID, ...event })

      req.reply({ roll, position: finalPosition, event: event?.type ?? 'normal' })
      await this.send({ event: 'rollDice', entity: 'Players', params: [{ ID: playerID }] })
    })

    this.on('confirmMove', 'Players', async (req) => {
      const player = await SELECT.one.from(Players).where({ ID: req.params[0].ID })
      if (!player) return req.error(404, 'Player not found')
      if (player.position === 100) {
      await this.send({ event: 'winGame', entity: 'Players', params: [{ ID: player.ID }] })
      return
      }

      const [{ n: count }] = await SELECT`count(*) as n`.from(TurnLog)
                             .where({ session_ID: player.session_ID })
      const turnNumber = (count || 0) + 1
      await INSERT.into(TurnLog).entries({
            ID: cds.utils.uuid(),
            session_ID: player.session_ID,
            player_ID: player.ID,
            turnNumber,
            diceRoll: player.lastRoll,
            fromSquare: player.prevPosition,            // pre-roll position stored by rollDice
            toSquare: player.position,
            eventType: player.lastEventType ?? 'normal', // event type stored by rollDice
            timestamp: new Date().toISOString()
      })

      const players = await SELECT.from(Players)
                    .where({ session_ID: player.session_ID })
                    .orderBy('turnOrder')

      const idx = players.findIndex(p => p.ID === player.ID)
      let nextIdx = (idx + 1) % players.length
      let guard = 0
      while (players[nextIdx].TurnStatus === 'Finished' && guard++ < players.length) {
          nextIdx = (nextIdx + 1) % players.length
      }
      const next = players[nextIdx]

      await this.emit('TurnComplete', {
          sessionID: player.session_ID,
          playerID: player.ID,
          nextPlayerID: next.ID,
          turnNumber
      })

      await UPDATE(Players)
          .set({ TurnStatus: 'Playing' })
          .where({ ID: next.ID })

    this.after('TurnComplete', async (_results, req) => {
      const data = req.data
      console.log(`[TurnComplete] session=${data.sessionID} nextPlayer=${data.nextPlayerID} turn=${data.turnNumber}`)
     })

    this.on('blockPlayer', 'Players', async (req) => {
      req.info('Player is blocked and will skip their next turn.')
    })

    this.on('unblockPlayer', 'Players', async (req) => {

    })

    this.on('winGame', 'Players', async (req) => {
      const player = await SELECT.one.from(Players).where({ ID: req.params[0].ID })
      if (!player) return req.error(404, 'Player not found')
      await UPDATE('GameSessions')
        .set({
          finishedAt: new Date().toISOString(),
          winner_ID: player.ID
        })
        .where({ ID: player.session_ID })

      await this.emit('GameWon', { playerID: player.ID, sessionID: player.session_ID })
    })

    this.on('skipTurn', 'Players', async (req) => {
      const player = await SELECT.one.from(Players).where({ ID: req.params[0].ID })
      await UPDATE(Players)
        .set({ turnsBlocked: (player.turnsBlocked || 0) + 1 })
        .where({ ID: player.ID })
    })
  }
)
    this.on('startGame', 'GameSessions', async (req) => {
      const sessionID = req.params[0].ID
      const players = await SELECT.from(Players)
                      .where({ session_ID: sessionID })
                      .orderBy('turnOrder')

      if (players.length < 2) {
          return req.reject(400, 'A game needs at least 2 players to start.')
      }

      await UPDATE(Players)
            .set({ TurnStatus: 'Playing' })
            .where({ ID: players[0].ID })

      await UPDATE('GameSessions')
            .set({ startedAt: new Date().toISOString() })
            .where({ ID: sessionID })
     })
     
    this.on('endGame', 'GameSessions', async (req) => {
      await UPDATE('GameSessions')
            .set({ finishedAt: new Date().toISOString() })
            .where({ ID: req.params[0].ID })
    })
    this.on('mcpStartGame', async (req) => {
      await this.send({ event: 'startGame', entity: 'GameSessions', params: [{ ID: req.data.sessionID }] })
      return `Game started for session ${req.data.sessionID}`
    })
    this.on('mcpRollDice', async (req) => {
      return await this.send({ event: 'rollDice', entity: 'Players', params: [{ ID: req.data.playerID }] })
    })
    this.on('mcpConfirmMove', async (req) => {
      await this.send({ event: 'confirmMove', entity: 'Players', params: [{ ID: req.data.playerID }] })
      return `Move confirmed for player ${req.data.playerID}`
    })
    this.on('mcpBoardState', async (req) => {
      return await SELECT.from(Players).where({ session_ID: req.data.sessionID })
          .columns('name','position','TurnStatus','lastRoll').orderBy('turnOrder')
    })
    this.on('mcpBoardMap', async () => SELECT.from(BoardSquares).orderBy('square'))
    return super.init()
}
}