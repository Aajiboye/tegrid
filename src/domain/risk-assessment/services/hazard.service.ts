import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { HazardRepository } from '../repositories/hazard.repo';
import { CreateHazardDto } from '../dtos/create-hazard.dto';
import { UpdateHazardDto } from '../dtos/update-hazard.dto';
import { Hazard } from '../models/hazard.model';
import { Types } from 'mongoose';
import { HazardType, HazardRiskCategory } from '../enums/risk-assessment.enum';
import { JobTypeRepository } from 'src/domain/jobs/repositories/job-type.repo';

@Injectable()
export class HazardService {
    constructor(
        private readonly hazardRepository: HazardRepository,
        private readonly jobTypeRepository: JobTypeRepository,
    ) {}

    async create(dto: CreateHazardDto, adminId: string): Promise<Hazard> {
        const data: any = {
            question: dto.question,
            description: dto.description || '',
            riskCategory: dto.riskCategory,
            hazardType: dto.hazardType,
            severityWeight: dto.severityWeight,
            createdBy: new Types.ObjectId(adminId),
        };

        if (dto.jobTypes && dto.jobTypes.length > 0) {
            data.jobTypes = dto.jobTypes.map((id) => new Types.ObjectId(id));
        }
        // Empty array = global by default from schema

        return this.hazardRepository.create(data);
    }

    async update(id: string, dto: UpdateHazardDto): Promise<Hazard> {
        const existing = await this.hazardRepository.findById(id);
        if (!existing) {
            throw new NotFoundException('Hazard not found');
        }

        const data: any = {};
        if (dto.question !== undefined) data.question = dto.question;
        if (dto.description !== undefined) data.description = dto.description;
        if (dto.riskCategory !== undefined) data.riskCategory = dto.riskCategory;
        if (dto.hazardType !== undefined) data.hazardType = dto.hazardType;
        if (dto.severityWeight !== undefined) data.severityWeight = dto.severityWeight;
        if (dto.jobTypes !== undefined) {
            data.jobTypes = dto.jobTypes.length > 0
                ? dto.jobTypes.map((id) => new Types.ObjectId(id))
                : [];
        }

        const updated = await this.hazardRepository.update(id, data);
        if (!updated) {
            throw new NotFoundException('Hazard not found after update');
        }
        return updated;
    }

    async softDelete(id: string): Promise<void> {
        const existing = await this.hazardRepository.findById(id);
        if (!existing) {
            throw new NotFoundException('Hazard not found');
        }
        await this.hazardRepository.softDelete(id);
    }

    async findAll(filter: { isActive?: boolean; jobType?: string } = {}): Promise<Hazard[]> {
        return this.hazardRepository.findAll(filter);
    }

    async findById(id: string): Promise<Hazard> {
        const hazard = await this.hazardRepository.findById(id);
        if (!hazard) {
            throw new NotFoundException('Hazard not found');
        }
        return hazard;
    }

    async findByJobType(jobTypeId: string): Promise<Hazard[]> {
        return this.hazardRepository.findByJobType(jobTypeId);
    }

    async seedDefaultHazards(adminId: string): Promise<{ created: number }> {
        const existingCount = await this.hazardRepository.findAll({ isActive: true }).then((h) => h.length);
        if (existingCount > 0) {
            throw new ConflictException('Hazards already seeded. Use the create endpoint to add more.');
        }

        const hazards = await this.getDefaultHazards(adminId);
        for (const hazard of hazards) {
            await this.hazardRepository.create(hazard);
        }

        return { created: hazards.length };
    }

    /**
     * Assigns job types to existing global hazards by matching hazard category to serviceCategory.
     * Only updates hazards that currently have an empty jobTypes array (global).
     */
    async assignJobTypesToHazards(): Promise<{ updated: number }> {
        // Map hazard type enum values to service category strings
        const hazardTypeServiceCategoryMap: Record<string, string> = {
            [HazardType.ELECTRICAL]: 'Electrical & Power',
            [HazardType.PLUMBING]: 'Plumbing & Sanitation',
            [HazardType.CARPENTRY]: 'Carpentry & Joinery',
            [HazardType.PAINTING]: 'Painting & Decorating',
            [HazardType.REFRIGERATION]: 'Refrigeration & AC',
            [HazardType.ELECTRONICS]: 'Electronics & Gadgets',
            [HazardType.CLEANING]: 'Cleaning & Sanitation',
            [HazardType.WELDING]: 'Welding & Fabrication',
            [HazardType.FIRE_SAFETY]: 'Fire Safety & Protection',
            [HazardType.PEST_CONTROL]: 'Pest Control & Fumigation',
            [HazardType.FIRE]: 'Fire Safety & Protection',
            [HazardType.STRUCTURAL]: 'Carpentry & Joinery',
            [HazardType.HEIGHT_WORK]: 'Painting & Decorating',
            [HazardType.CONFINED_SPACE]: 'Plumbing & Sanitation',
            [HazardType.CHEMICAL]: 'Cleaning & Sanitation',
        };

        // Find all global hazards (empty jobTypes)
        const allHazards = await this.hazardRepository.findByJobType(null);
        console.log(`Found ${allHazards.length} global hazards to process for job type assignment.`);
        let updatedCount = 0;

        for (const hazard of allHazards) {
            const serviceCategory = hazardTypeServiceCategoryMap[hazard.hazardType];
            if (!serviceCategory) continue; // skip GENERAL and other uncategorised types — stay global

            const jobTypes = await this.jobTypeRepository.findByServiceCategory(serviceCategory);
            if (jobTypes.length === 0) continue;

            const jobTypeIds = jobTypes.map((jt) => jt._id instanceof Types.ObjectId ? jt._id : new Types.ObjectId(jt._id));

            await this.hazardRepository.update(hazard._id!.toString(), { jobTypes: jobTypeIds } as any);
            updatedCount++;
        }

        return { updated: updatedCount };
    }

    private async getDefaultHazards(adminId: string): Promise<any[]> {
        const adminObjectId = new Types.ObjectId(adminId);
        const hazards: any[] = [];

        // Resolve job type ObjectIds by service category for targeted hazards
        const jobTypeIdsByCategory: Record<string, Types.ObjectId[]> = {};
        const categories = [
            'Electrical & Power',
            'Plumbing & Sanitation',
            'Carpentry & Joinery',
            'Painting & Decorating',
            'Refrigeration & AC',
            'Electronics & Gadgets',
            'Cleaning & Sanitation',
            'Welding & Fabrication',
            'Fire Safety & Protection',
            'Pest Control & Fumigation',
        ];
        for (const cat of categories) {
            const jts = await this.jobTypeRepository.findByServiceCategory(cat);
            jobTypeIdsByCategory[cat] = jts.map((jt) => {
                const id = jt._id;
                return id instanceof Types.ObjectId ? id : new Types.ObjectId(id);
            });
        }

        // --- Electrical (TRADE_SPECIFIC) ---
        const electricalHazards = [
            { q: 'Are there exposed live wires or裸露 cables at the work site?', desc: 'Exposed conductors pose immediate electric shock risk.', weight: 5 },
            { q: 'Is the work area wet or damp near electrical panels or equipment?', desc: 'Water increases conductivity and electrocution risk.', weight: 4 },
            { q: 'Are there signs of overloaded circuits (tripped breakers, warm outlets)?', desc: 'Overloaded circuits can cause fires.', weight: 4 },
            { q: 'Is the grounding system missing or visibly damaged?', desc: 'Improper grounding eliminates a critical safety path.', weight: 4 },
            { q: 'Is there damaged insulation on wiring or cables?', desc: 'Damaged insulation exposes conductors and creates short-circuit risk.', weight: 4 },
            { q: 'Is there potential for arc flash (high-energy electrical discharge)?', desc: 'Arc flash can cause severe burns and blast injuries.', weight: 5 },
            { q: 'Are lockout/tagout procedures not applied to the equipment?', desc: 'Unexpected energization can cause serious injury.', weight: 5 },
            { q: 'Will you be working near energized/裸露 parts?', desc: 'Working near live parts requires additional precautions.', weight: 4 },
            { q: 'Is adequate Personal Protective Equipment (PPE) for electrical work unavailable?', desc: 'Proper PPE is essential for electrical safety.', weight: 3 },
            { q: 'Are there temporary wiring or extension cords being used as permanent wiring?', desc: 'Improper wiring creates fire and shock hazards.', weight: 3 },
        ];
        for (const h of electricalHazards) {
            hazards.push({
                question: h.q,
                description: h.desc,
                riskCategory: HazardRiskCategory.TRADE_SPECIFIC,
                hazardType: HazardType.ELECTRICAL,
                severityWeight: h.weight,
                jobTypes: jobTypeIdsByCategory['Electrical & Power'] || [],
                isActive: true,
                createdBy: adminObjectId,
            });
        }

        // --- Plumbing (TRADE_SPECIFIC) ---
        const plumbingHazards = [
            { q: 'Is there risk of exposure to raw sewage or wastewater?', desc: 'Sewage contains harmful bacteria and pathogens.', weight: 4 },
            { q: 'Is there a possibility of a gas leak (natural gas or propane) at the site?', desc: 'Gas leaks pose explosion and asphyxiation risks.', weight: 5 },
            { q: 'Will you be working in a confined space (crawlspace, under sink, attic)?', desc: 'Confined spaces have limited entry/exit and ventilation.', weight: 4 },
            { q: 'Are there suspected asbestos-containing materials in old pipes or insulation?', desc: 'Asbestos fibres are carcinogenic when disturbed.', weight: 5 },
            { q: 'Are there high-pressure water or steam lines in the work area?', desc: 'High-pressure lines can burst or cause injection injuries.', weight: 4 },
            { q: 'Have chemical drain cleaners been used recently in the pipes?', desc: 'Residual chemicals can cause burns or toxic fumes.', weight: 3 },
            { q: 'Is there visible mold growth in the work area?', desc: 'Mold spores cause respiratory issues and allergic reactions.', weight: 3 },
            { q: 'Is there risk of hot water scalding from pipes or equipment?', desc: 'Hot water and steam can cause severe burns.', weight: 3 },
            { q: 'Are there slippery surfaces from water, grease, or other substances?', desc: 'Slippery floors increase fall risk.', weight: 2 },
            { q: 'Is there inadequate lighting in the work area (basement, crawlspace)?', desc: 'Poor lighting increases accident risk.', weight: 2 },
        ];
        for (const h of plumbingHazards) {
            hazards.push({
                question: h.q,
                description: h.desc,
                riskCategory: HazardRiskCategory.TRADE_SPECIFIC,
                hazardType: HazardType.PLUMBING,
                severityWeight: h.weight,
                jobTypes: jobTypeIdsByCategory['Plumbing & Sanitation'] || [],
                isActive: true,
                createdBy: adminObjectId,
            });
        }

        // --- Carpentry (TRADE_SPECIFIC) ---
        const carpentryHazards = [
            { q: 'Is there risk of kickback from power tools (table saw, circular saw)?', desc: 'Kickback can cause severe lacerations.', weight: 4 },
            { q: 'Are there flying debris or wood chips that could cause eye injury?', desc: 'Debris can cause eye injuries without proper protection.', weight: 3 },
            { q: 'Are ladders or scaffolding unstable or improperly positioned?', desc: 'Falls from height are a leading cause of injury.', weight: 4 },
            { q: 'Are there pinch points from machinery or materials?', desc: 'Pinch points can cause crush injuries.', weight: 3 },
            { q: 'Is there hazardous dust (wood dust, silica) being generated?', desc: 'Inhalation of fine dust causes respiratory disease.', weight: 3 },
            { q: 'Are there exposed sharp blades or cutting edges?', desc: 'Sharp tools and blades pose laceration risk.', weight: 4 },
            { q: 'Is there risk of heavy materials falling (timber, sheets)?', desc: 'Falling materials can cause serious injury.', weight: 4 },
            { q: 'Is the work area cluttered with trip hazards?', desc: 'Clutter increases fall and injury risk.', weight: 2 },
        ];
        for (const h of carpentryHazards) {
            hazards.push({
                question: h.q,
                description: h.desc,
                riskCategory: HazardRiskCategory.TRADE_SPECIFIC,
                hazardType: HazardType.CARPENTRY,
                severityWeight: h.weight,
                jobTypes: jobTypeIdsByCategory['Carpentry & Joinery'] || [],
                isActive: true,
                createdBy: adminObjectId,
            });
        }

        // --- Painting (TRADE_SPECIFIC) ---
        const paintingHazards = [
            { q: 'Are there strong fumes from paints, solvents, or thinners?', desc: 'Inhalation of VOCs can cause dizziness and respiratory issues.', weight: 3 },
            { q: 'Is the ladder or work platform unstable for reaching high areas?', desc: 'Falls from ladders are common in painting work.', weight: 4 },
            { q: 'Is there risk of lead-based paint in buildings built before 1978?', desc: 'Lead dust is toxic, especially to children and pregnant women.', weight: 4 },
            { q: 'Is the work area poorly ventilated?', desc: 'Poor ventilation increases inhalation of harmful substances.', weight: 3 },
            { q: 'Is there risk of chemical skin contact with paints or solvents?', desc: 'Some chemicals cause dermatitis or are absorbed through skin.', weight: 3 },
            { q: 'Are you working at height on scaffolding or elevated platforms?', desc: 'Working at height requires fall protection.', weight: 4 },
            { q: 'Is there risk of fire from flammable paints or solvents?', desc: 'Many paints and solvents are highly flammable.', weight: 4 },
        ];
        for (const h of paintingHazards) {
            hazards.push({
                question: h.q,
                description: h.desc,
                riskCategory: HazardRiskCategory.TRADE_SPECIFIC,
                hazardType: HazardType.PAINTING,
                severityWeight: h.weight,
                jobTypes: jobTypeIdsByCategory['Painting & Decorating'] || [],
                isActive: true,
                createdBy: adminObjectId,
            });
        }

        // --- Common Hazards (COMMON — apply to all trades, empty jobTypes) ---
        const commonHazards = [
            { q: 'Is there inadequate or missing Personal Protective Equipment (PPE) for this job?', desc: 'PPE is the last line of defence against workplace hazards.', weight: 4 },
            { q: 'Are there unsecured heavy objects or materials overhead?', desc: 'Overhead hazards can cause serious injury from falling objects.', weight: 4 },
            { q: 'Is the worksite poorly lit or in a dark area?', desc: 'Poor lighting increases the risk of accidents and errors.', weight: 2 },
            { q: 'Are there trip hazards such as cables, tools, or debris on the floor?', desc: 'Trip hazards are one of the most common workplace accidents.', weight: 2 },
            { q: 'Is there inadequate access to clean water or first aid supplies?', desc: 'Lack of basic facilities delays emergency response.', weight: 2 },
            { q: 'Is the work area too hot, cold, or exposed to extreme weather?', desc: 'Extreme temperatures cause heat stress or hypothermia.', weight: 3 },
            { q: 'Are there aggressive animals or pests at the worksite?', desc: 'Animal bites and stings pose health risks.', weight: 2 },
            { q: 'Is there risk of fire from combustible materials near the work area?', desc: 'Fire can spread rapidly in cluttered environments.', weight: 4 },
        ];
        for (const h of commonHazards) {
            hazards.push({
                question: h.q,
                description: h.desc,
                riskCategory: HazardRiskCategory.COMMON,
                hazardType: HazardType.GENERAL,
                severityWeight: h.weight,
                jobTypes: [], // Empty = applies to all
                isActive: true,
                createdBy: adminObjectId,
            });
        }

        return hazards;
    }
}
