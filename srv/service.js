const cds = require('@sap/cds')
console.log(">>> game-service.js loaded");
module.exports = class GameService extends cds.ApplicationService {
  async init() {

    const { Players, BoardSquares } = this.entities

    this.on('startTurn', 'Players', async (req) => {
    })

    this.on('rollDice', 'Players', async (req) => {
      console.log("rollDice handler executed");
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
        .set({ position: finalPosition, lastRoll: roll })
        .where({ ID: player.ID })

      if (event) await this.emit('BoardEvent', { playerID: player.ID, ...event })

      req.reply({ roll, position: finalPosition, event: event?.type ?? 'normal' })
    })

    this.on('confirmMove', 'Players', async (req) => {
    this.on('blockPlayer', 'Players', async (req) => {
      req.info('Player is blocked and will skip their next turn.')
    })

    this.on('unblockPlayer', 'Players', async (req) => {

    })

    this.on('winGame', 'Players', async (req) => {
      const player = await SELECT.one.from(Players).where({ ID: req.params[0].ID })
      if (!player) return req.error(404, 'Player not found')
      await UPDATE('snakeladder.GameSessions')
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
    return super.init()
  },
)}
}