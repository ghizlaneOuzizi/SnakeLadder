namespace OzsnakeLadder;

type TurnStatus : String enum {
  Waiting;    
  Playing;    
  Moving;     
  Blocked;   
  Finished;   
}
entity BoardSquares
{
    key square : Integer;
    snakeTo : Integer;
    ladderTo : Integer;
    isDoubleHead : Boolean default false;
}
@flow.status: SessionStatus
entity GameSessions
{
    key ID : UUID;
    name : String(100);
    @cds.on.insert: $now
    createdAt : Timestamp;
    startedAt : Timestamp;
    finishedAt : Timestamp;
    winner : Association to Players;
    @readonly
    SessionStatus : SessionStatus default #Lobby;
}

entity Players
{
    key ID : UUID;
    session : Association to GameSessions;
    name : String(100);
    turnOrder : Integer;
    lastRoll : Integer;
    //@readonly
    position    : Integer default 1;      // current square (1–100)
    //@readonly
    TurnStatus  : TurnStatus default #Waiting;
    prevPosition  : Integer default 1;    // position before last dice roll
    lastEventType : String(20); 
}

entity TurnLog {
    key ID          : UUID;
    session     : Association to GameSessions;
    player      : Association to Players;
    turnNumber  : Integer;
    diceRoll    : Integer;
    fromSquare  : Integer;
    toSquare    : Integer;
    eventType   : String(20);   // 'normal' | 'ladder' | 'snake' | 'doubleSnake' | 'win' | 'blocked'
    timestamp   : Timestamp;
}
type SessionStatus : String enum {
  Lobby;      // Accepting players, not yet started
  InProgress; // Game is running
  Complete;   // A player has won
}
