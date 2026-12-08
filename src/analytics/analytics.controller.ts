import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service.js';
import { QueryAnalyticsDto } from './dto/query-analytics.dto.js';
import { QueryTrendDto } from './dto/query-trend.dto.js';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';

@ApiTags('Analytics')
@Controller('analytics')
export class AnalyticsController {
    constructor(private readonly analyticsService: AnalyticsService) {}

    @Get()
    getOverview(
        @CurrentUser() user: AuthUser,
        @Query() query: QueryAnalyticsDto,
    ) {
        return this.analyticsService.getOverview(user.id, query);
    }

    @Get('forecast')
    getForecast(@CurrentUser() user: AuthUser) {
        return this.analyticsService.getForecast(user.id);
    }

    @Get('trend')
    getTrend(@CurrentUser() user: AuthUser, @Query() query: QueryTrendDto) {
        return this.analyticsService.getTrend(user.id, query.months);
    }
}
