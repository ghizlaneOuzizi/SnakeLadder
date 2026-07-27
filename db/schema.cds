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

entity GameSessions
{
    key ID : UUID;
    name : String(100);
    createdAt : Timestamp;
    startedAt : Timestamp;
    finishedAt : Timestamp;
    winner : Association to Players;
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
}
