export enum HazardType {
    ELECTRICAL = 'ELECTRICAL',
    FIRE = 'FIRE',
    STRUCTURAL = 'STRUCTURAL',
    CHEMICAL = 'CHEMICAL',
    BIOLOGICAL = 'BIOLOGICAL',
    HEIGHT_WORK = 'HEIGHT_WORK',
    CONFINED_SPACE = 'CONFINED_SPACE',
    WEATHER = 'WEATHER',
    GENERAL = 'GENERAL',
}

export enum RiskLevel {
    LOW = 'LOW',
    MODERATE = 'MODERATE',
    HIGH = 'HIGH',
    CRITICAL = 'CRITICAL',
}

export enum RiskAssessmentStatus {
    COMPLETED = 'COMPLETED',
    SKIPPED = 'SKIPPED',
}
