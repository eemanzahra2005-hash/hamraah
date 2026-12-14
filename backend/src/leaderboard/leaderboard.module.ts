// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { LeaderboardController } from './leaderboard.controller';
import { LeaderboardService } from './leaderboard.service';

// Day 5: read-only. It only needs the DataSource (one SQL query), so it
// imports no other module and no repository.
@Module({
  controllers: [LeaderboardController],
  providers: [LeaderboardService],
})
export class LeaderboardModule {}
