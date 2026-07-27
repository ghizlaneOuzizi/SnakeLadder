using { OzsnakeLadder as my } from '../db/schema.cds';

@protocol: [
  { kind: 'odata-v4', path: '/service/OzsnakeLadderService' },
  { kind: 'mcp', path: '/mcp/game' }
]
@title: 'Snake & Ladder Game'
service OzsnakeLadderService
{
  @title: 'Game Sessions'
  @description: 'Create a session, add players, then call startGame. SessionStatus: Lobby → InProgress → Complete.'
  @flow.status: SessionStatus
  entity GameSessions as projection on my.GameSessions actions {

  @from: [ #Lobby ]
  @to: #InProgress
  action startGame();

  @from: [ #InProgress ]
  @to: #Complete
  action endGame();
  
 }
  @title: 'Players'
  @description: 'Each player has a position (1-100) and TurnStatus. Call rollDice when Playing, then confirmMove to end the turn.'
  @flow.status: TurnStatus
  @cds.redirection.target
  entity Players as projection on my.Players actions {

    @from: [ #Waiting ]
    @to: #Playing
    action startTurn();

    @from: [ #Playing ]
    @to: #Moving
    action rollDice() returns Integer;

    @from: [ #Moving ]
    @to: #Waiting                  // transitions to next player in Week 3
    action confirmMove();

    @from: [ #Moving ]
    @to: #Blocked                  // double-headed snake bite
    action blockPlayer();

    @from: [ #Blocked ]
    @to: $flow.previous            // restores pre-block status
    action unblockPlayer();

    @from: [ #Moving ]
    @to: #Finished
    action winGame();

    @from: [ #Blocked ]
    @to: $flow.previous
    action skipTurn();
  }

  entity BoardSquares as projection on my.BoardSquares;
  entity TurnLog as projection on my.TurnLog;
  
  function mcpStartGame(sessionID: UUID) returns String;
  function mcpRollDice(playerID: UUID) returns { roll: Integer; position: Integer; event: String; };
  function mcpConfirmMove(playerID: UUID) returns String;
  function mcpBoardState(sessionID: UUID) returns array of {
      name: String; position: Integer; TurnStatus: String; lastRoll: Integer;
   };

/** All 100 squares with snake/ladder info. */
function mcpBoardMap() returns array of {
  square: Integer; snakeTo: Integer; ladderTo: Integer; isDoubleHead: Boolean;
};
}
  @title: 'Board State'
  @description: 'Live view of all player positions. Filter by session_ID to see a specific game.'
  @readonly
  entity BoardState as select from my.Players {
    key ID,
    name, position, TurnStatus, lastRoll,
    session.ID   as session_ID : UUID,   // typed alias — makes session_ID OData-filterable
    session.name as sessionName
  };
annotate OzsnakeLadderService with @requires :
[
    'authenticated-user'
];
event BoardEvent {
  playerID : UUID;
  type     : String;  
  ![from]  : Integer;  
  ![to]    : Integer;
}

event GameWon {
  playerID  : UUID;
  sessionID : UUID;
}

event TurnComplete {
  sessionID    : UUID;
  playerID     : UUID;
  nextPlayerID : UUID;
  turnNumber   : Integer;
}
