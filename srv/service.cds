using { OzsnakeLadder as my } from '../db/schema.cds';

@path : '/service/OzsnakeLadderService'
service OzsnakeLadderService
{
    entity GameSessions as projection on my.GameSessions;

  @flow.status: TurnStatus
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
}

//annotate OzsnakeLadderService with @requires :
//[
//    'authenticated-user'
//];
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
