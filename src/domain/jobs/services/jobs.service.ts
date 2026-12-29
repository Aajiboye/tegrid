import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JobTypeRepository } from '../repositories/job-type.repo';
import { JobRequestRepository } from '../repositories/job-request.repo';
import { CreateJobRequestDto, JobRequestResponseDto } from '../dtos/job-request.dto';
import { Types } from 'mongoose';
import { PageOptions, PaginatedResponse } from 'src/shared/dtos/pagination';
import { HomeOwner } from 'src/domain/identity/models/home-owner-user.model';
import { UserType } from 'src/domain/identity/enums/user-types.enum';
import { TradePersonUserRepository } from '../../identity/repositories/trade-person-user.repo';
import { HomeOwnerKycService } from 'src/domain/identity/services/home-owner-kyc.service';
import { TradePersonKycService } from 'src/domain/identity/services/trade-person-kyc.service';
import { TradePersonKycRepository } from '../../identity/repositories/trade-person-kyc.repo';
import { NotificationService } from '../../notifications/services/notification.service';
import { SettingsCheckerService } from 'src/domain/settings/services/settings-checker.service';

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly jobTypeRepo: JobTypeRepository,
    private readonly jobReqRepo: JobRequestRepository,
    private readonly tradePersonUserRepo: TradePersonUserRepository,
    private readonly tradePersonKycRepo: TradePersonKycRepository,
    private readonly homeOwnerKycService: HomeOwnerKycService,
    private readonly tradePersonKycService: TradePersonKycService,
    private readonly notificationService: NotificationService,
    private readonly configService: ConfigService,
    private readonly settingsChecker: SettingsCheckerService,
  ) {}

  private mapJobRequestToDto(it: any) {
    return {
      _id: it._id?.toString(),
      title: it.title,
      description: it.description,
      budget: it.budget,
      currency: it.currency,
      preferredDate: it.preferredDate ? new Date(it.preferredDate).toISOString() : undefined,
      preferredTime: it.preferredTime,
      homeAddress: it.homeAddress,
      location: it.location,
      photos: it.photos || [],
      visibility: it.visibility,
      jobType: it.jobType,
      createdBy: it.createdBy,
      tradespersonId: it.tradespersonId ? it.tradespersonId.toString() : undefined,
      codeVerified: !!it.codeVerified,
      createdAt: it.createdAt ? new Date(it.createdAt).toISOString() : undefined,
      status: it.status,
    };
  }

  async seedDefaultJobTypes() {
    const jobTypes = [
      { categorySlug: 'TEG-001', title: 'Domestic Electrician', serviceCategory: 'Electrical & Power', typicalServices: 'Fault finding; sockets; lighting; circuit repairs', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Basic Electrical Safety for Technicians' },
      { categorySlug: 'TEG-002', title: 'Commercial Electrical Maintenance', serviceCategory: 'Electrical & Power', typicalServices: 'Office lighting; distribution-board maintenance; planned maintenance', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Electrical Safety for Critical Installations' },
      { categorySlug: 'TEG-003', title: 'Generator Technician', serviceCategory: 'Electrical & Power', typicalServices: 'Generator servicing; diagnostics; minor repairs', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Generator Installation, Operation and Maintenance Safety' },
      { categorySlug: 'TEG-004', title: 'Solar PV Installer', serviceCategory: 'Electrical & Power', typicalServices: 'Rooftop panels; wiring; system servicing', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Electrical Safety for Critical Installations' },
      { categorySlug: 'TEG-005', title: 'Inverter & Battery Technician', serviceCategory: 'Electrical & Power', typicalServices: 'Home inverter installation; battery replacement; repairs', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Electrical Safety for Critical Installations' },
      { categorySlug: 'TEG-006', title: 'UPS Technician', serviceCategory: 'Electrical & Power', typicalServices: 'UPS installation; batteries; routine maintenance', rolloutPhase: 2, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Basic Electrical Safety for Technicians' },
      { categorySlug: 'TEG-007', title: 'Lighting & Fan Installer', serviceCategory: 'Electrical & Power', typicalServices: 'Light fittings; ceiling fans; exhaust fans; repairs', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Basic Electrical Safety for Technicians' },
      { categorySlug: 'TEG-008', title: 'Domestic Plumber', serviceCategory: 'Plumbing & Sanitation', typicalServices: 'Leaks; taps; pipes; toilets; showers', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-009', title: 'Commercial Plumbing Maintenance', serviceCategory: 'Plumbing & Sanitation', typicalServices: 'Routine water-system maintenance; sanitary fixtures', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-010', title: 'Drain Unblocking Technician', serviceCategory: 'Plumbing & Sanitation', typicalServices: 'Drain blockage; rodding; jetting', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-011', title: 'Septic Tank Evacuation Operator', serviceCategory: 'Plumbing & Sanitation', typicalServices: 'Vacuum-truck desludging; disposal coordination', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Maintenance Risk Management' },
      { categorySlug: 'TEG-012', title: 'Sewage Treatment Plant Maintenance', serviceCategory: 'Plumbing & Sanitation', typicalServices: 'Small packaged STP servicing; pump and filter maintenance', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Maintenance Risk Management' },
      { categorySlug: 'TEG-013', title: 'Water Pump Technician', serviceCategory: 'Plumbing & Sanitation', typicalServices: 'Domestic booster pumps; submersible pump repair', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-014', title: 'Water Tank Cleaning Technician', serviceCategory: 'Plumbing & Sanitation', typicalServices: 'Tank cleaning; disinfection; minor fittings', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Maintenance Risk Management' },
      { categorySlug: 'TEG-015', title: 'Water Filter & Purifier Technician', serviceCategory: 'Plumbing & Sanitation', typicalServices: 'Filter installation; cartridge replacement; servicing', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-016', title: 'Split AC Installer & Repairer', serviceCategory: 'Cooling & Refrigeration', typicalServices: 'Split AC installation; servicing; leak diagnosis', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness or Basic Electrical Safety for Technicians' },
      { categorySlug: 'TEG-017', title: 'Commercial HVAC Maintenance', serviceCategory: 'Cooling & Refrigeration', typicalServices: 'Small office HVAC maintenance; filters; diagnostics', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness or Basic Electrical Safety for Technicians' },
      { categorySlug: 'TEG-018', title: 'Refrigerator & Freezer Repairer', serviceCategory: 'Cooling & Refrigeration', typicalServices: 'Domestic fridge and freezer servicing', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness or Basic Electrical Safety for Technicians' },
      { categorySlug: 'TEG-019', title: 'Cold Room Maintenance Technician', serviceCategory: 'Cooling & Refrigeration', typicalServices: 'Cold-room servicing; controls; minor component repairs', rolloutPhase: 2, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Maintenance Risk Management' },
      { categorySlug: 'TEG-020', title: 'Washing Machine Repairer', serviceCategory: 'Appliances & Electronics', typicalServices: 'Washing machine installation; servicing; repairs', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness or Basic Electrical Safety for Technicians' },
      { categorySlug: 'TEG-021', title: 'Cooker & Oven Repairer', serviceCategory: 'Appliances & Electronics', typicalServices: 'Electric cooker; oven; hob repair', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Maintenance Risk Management' },
      { categorySlug: 'TEG-022', title: 'Microwave & Small Appliance Repairer', serviceCategory: 'Appliances & Electronics', typicalServices: 'Microwave; blender; small appliance repairs', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Maintenance Risk Management' },
      { categorySlug: 'TEG-023', title: 'Television & Audio Repairer', serviceCategory: 'Appliances & Electronics', typicalServices: 'TV; soundbar; home audio repairs', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness or Basic Electrical Safety for Technicians' },
      { categorySlug: 'TEG-024', title: 'Computer & Laptop Technician', serviceCategory: 'Appliances & Electronics', typicalServices: 'Laptop and desktop repairs; upgrades', rolloutPhase: 1, risk: 'Low', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-025', title: 'Printer & Office Equipment Technician', serviceCategory: 'Appliances & Electronics', typicalServices: 'Printers; scanners; copiers; servicing', rolloutPhase: 2, risk: 'Low', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-026', title: 'CCTV Installer', serviceCategory: 'Security & Connectivity', typicalServices: 'CCTV cameras; recorders; cabling; maintenance', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-027', title: 'Intruder Alarm Installer', serviceCategory: 'Security & Connectivity', typicalServices: 'Alarm panels; sensors; sirens; maintenance', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-028', title: 'Access Control Installer', serviceCategory: 'Security & Connectivity', typicalServices: 'Intercoms; card readers; electronic door access', rolloutPhase: 2, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-029', title: 'Network & Wi-Fi Technician', serviceCategory: 'Security & Connectivity', typicalServices: 'Routers; Wi-Fi; LAN cabling; repairs', rolloutPhase: 1, risk: 'Low', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-030', title: 'Smart Home Installer', serviceCategory: 'Security & Connectivity', typicalServices: 'Smart switches; sensors; home automation', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Building Automation and Maintenance Safety' },
      { categorySlug: 'TEG-031', title: 'Satellite TV Installer', serviceCategory: 'Security & Connectivity', typicalServices: 'Dishes; decoders; signal repair', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-032', title: 'Electric Gate & Garage Door Technician', serviceCategory: 'Security & Connectivity', typicalServices: 'Gate motors; controllers; sensors; repairs', rolloutPhase: 2, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Building Automation and Maintenance Safety' },
      { categorySlug: 'TEG-033', title: 'Locksmith', serviceCategory: 'Doors Windows & Fixtures', typicalServices: 'Lock replacement; lock repairs; key cutting', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-034', title: 'Door Fitter & Repairer', serviceCategory: 'Doors Windows & Fixtures', typicalServices: 'Internal doors; hinges; handles; adjustments', rolloutPhase: 1, risk: 'Low', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-035', title: 'Aluminium Window & Door Repairer', serviceCategory: 'Doors Windows & Fixtures', typicalServices: 'Sliding rollers; hinges; seals; minor fitting', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-036', title: 'Glazier & Glass Replacement', serviceCategory: 'Doors Windows & Fixtures', typicalServices: 'Broken panes; mirrors; glazing replacement', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-037', title: 'Blinds & Curtain Installer', serviceCategory: 'Doors Windows & Fixtures', typicalServices: 'Curtain rails; blinds; shutters; repairs', rolloutPhase: 1, risk: 'Low', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-038', title: 'Painter & Decorator', serviceCategory: 'Finishes & Minor Repairs', typicalServices: 'Repainting; touch-ups; minor surface preparation', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-039', title: 'Tiler & Grout Repairer', serviceCategory: 'Finishes & Minor Repairs', typicalServices: 'Tile replacement; regrouting; sealant', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-040', title: 'Plaster & POP Repairer', serviceCategory: 'Finishes & Minor Repairs', typicalServices: 'Small plaster repairs; ceiling patching', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-041', title: 'Carpenter & Joiner (Repairs)', serviceCategory: 'Finishes & Minor Repairs', typicalServices: 'Cabinet repairs; shelves; minor joinery', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-042', title: 'Cabinet & Wardrobe Installer', serviceCategory: 'Finishes & Minor Repairs', typicalServices: 'Flat-pack fitting; wardrobe repair; kitchen cabinet installation', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-043', title: 'Flooring Repair & Installer', serviceCategory: 'Finishes & Minor Repairs', typicalServices: 'Vinyl; laminate; carpet replacement; minor repairs', rolloutPhase: 2, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-044', title: 'Handyman / Minor Property Repairs', serviceCategory: 'Finishes & Minor Repairs', typicalServices: 'Shelves; fittings; simple non-regulated repairs', rolloutPhase: 1, risk: 'Low', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-045', title: 'Domestic Cleaner', serviceCategory: 'Cleaning & Property Care', typicalServices: 'Routine household cleaning', rolloutPhase: 1, risk: 'Low', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Cleaning Safety and Basic Occupational Hygiene' },
      { categorySlug: 'TEG-046', title: 'Office & Commercial Cleaner', serviceCategory: 'Cleaning & Property Care', typicalServices: 'Office cleaning; washrooms; routine cleaning', rolloutPhase: 1, risk: 'Low', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Cleaning Safety and Basic Occupational Hygiene' },
      { categorySlug: 'TEG-047', title: 'Deep Cleaning Specialist', serviceCategory: 'Cleaning & Property Care', typicalServices: 'Move-in/out; kitchen; bathroom deep cleaning', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Cleaning Safety and Basic Occupational Hygiene' },
      { categorySlug: 'TEG-048', title: 'Upholstery & Carpet Cleaner', serviceCategory: 'Cleaning & Property Care', typicalServices: 'Carpets; sofas; fabric cleaning', rolloutPhase: 1, risk: 'Low', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Cleaning Safety and Basic Occupational Hygiene' },
      { categorySlug: 'TEG-049', title: 'Water Tank & Exterior Surface Cleaner', serviceCategory: 'Cleaning & Property Care', typicalServices: 'Accessible tank exterior; walls; paved surfaces', rolloutPhase: 2, risk: 'Medium', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: '' },
      { categorySlug: 'TEG-050', title: 'Pest Control Technician', serviceCategory: 'Cleaning & Property Care', typicalServices: 'Domestic rodent and insect treatment', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Safe Handling and Use of Pesticides' },
      { categorySlug: 'TEG-051', title: 'Gardener & Grounds Maintenance', serviceCategory: 'Outdoor & Property Care', typicalServices: 'Grass cutting; hedges; garden upkeep', rolloutPhase: 1, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Basic Safety Awareness' },
      { categorySlug: 'TEG-052', title: 'Tree Pruning Specialist (Small Trees)', serviceCategory: 'Outdoor & Property Care', typicalServices: 'Ground-level and low-risk pruning', rolloutPhase: 2, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Basic Safety Awareness' },
      { categorySlug: 'TEG-053', title: 'Gutter Cleaning & Repair', serviceCategory: 'Outdoor & Property Care', typicalServices: 'Gutter clearing; downpipe repair', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Basic Safety Awareness' },
      { categorySlug: 'TEG-054', title: 'Roof Leak Repair Technician', serviceCategory: 'Outdoor & Property Care', typicalServices: 'Minor roof leaks; flashing; sheet replacement', rolloutPhase: 2, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Work at Height Safety' },
      { categorySlug: 'TEG-055', title: 'Fence & Gate Repairer', serviceCategory: 'Outdoor & Property Care', typicalServices: 'Fence patching; gate hinge and latch repairs', rolloutPhase: 2, risk: 'Medium', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-056', title: 'Minor Welding & Metal Repair', serviceCategory: 'Outdoor & Property Care', typicalServices: 'Gate welding; railing repair; small fabrication', rolloutPhase: 2, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Basic Welding and Fabrication Safety' },
      { categorySlug: 'TEG-057', title: 'Waste & Rubbish Collection', serviceCategory: 'Outdoor & Property Care', typicalServices: 'Non-hazardous household clearance; transport', rolloutPhase: 2, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Environmental and Waste Management' },
      { categorySlug: 'TEG-058', title: 'Fire Alarm Service Technician', serviceCategory: 'Fire & Life Safety', typicalServices: 'Detector replacement; testing; routine servicing', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Fire Alarm Installation and Maintenance Safety' },
      { categorySlug: 'TEG-059', title: 'Fire Extinguisher Service Provider', serviceCategory: 'Fire & Life Safety', typicalServices: 'Inspection; servicing; replacement coordination', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Fire Extinguisher Inspection and Maintenance Safety' },
      { categorySlug: 'TEG-060', title: 'Emergency Lighting Technician', serviceCategory: 'Fire & Life Safety', typicalServices: 'Emergency-light testing; battery replacement', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Maintenance Safety Awareness' },
      { categorySlug: 'TEG-061', title: 'Swimming Pool Maintenance Technician', serviceCategory: 'Specialist Maintenance', typicalServices: 'Water testing; cleaning; pump/filter maintenance', rolloutPhase: 1, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Swimming Pool Operations and Maintenance Safety' },
      { categorySlug: 'TEG-062', title: 'Water Treatment System Technician', serviceCategory: 'Specialist Maintenance', typicalServices: 'Domestic filtration; dosing equipment; maintenance', rolloutPhase: 2, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Water Treatment Operations and Maintenance Safety' },
      { categorySlug: 'TEG-063', title: 'Borehole Pump Maintenance Technician', serviceCategory: 'Specialist Maintenance', typicalServices: 'Pump servicing; replacement; minor repairs', rolloutPhase: 2, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Borehole Pump Installation and Maintenance Safety' },
      { categorySlug: 'TEG-064', title: 'Lift & Escalator Maintenance Provider', serviceCategory: 'Specialist Maintenance', typicalServices: 'Scheduled lift servicing; fault response', rolloutPhase: 3, risk: 'High', genericHsTraining: 'Maintenance Risk Management', coreHsTraining: 'Lift and Escalator Maintenance Safety' },
      { categorySlug: 'TEG-065', title: 'Small Business Equipment Technician', serviceCategory: 'Specialist Maintenance', typicalServices: 'POS terminals; small business equipment servicing', rolloutPhase: 3, risk: 'Low', genericHsTraining: 'Maintenance Safety Awareness', coreHsTraining: 'Electrical and Electronic Equipment Maintenance Safety' },
    ];

    for (const jt of jobTypes) {
      const existing = await this.jobTypeRepo.findOne({ categorySlug: jt.categorySlug });
      if (!existing) {
        await this.jobTypeRepo.create({
          categorySlug: jt.categorySlug,
          title: jt.title,
          serviceCategory: jt.serviceCategory,
          typicalServices: jt.typicalServices,
          description: jt.typicalServices,
          genericHsTraining: jt.genericHsTraining,
          coreHsTraining: jt.coreHsTraining,
          rolloutPhase: jt.rolloutPhase,
          risk: jt.risk,
        });
      }
    }
  }

  async createJobRequest(user: HomeOwner, dto: CreateJobRequestDto) {
    const userKycProfile = await this.homeOwnerKycService.getKycProfile(user);
    if(userKycProfile.status !== 'APPROVED') {
      throw new BadRequestException('User KYC must be verified to create a job request');
    }

        // validate jobType exists
    const jt = await this.jobTypeRepo.findOne({ _id: dto.jobTypeId });
    if (!jt) throw new NotFoundException('Job type not found');

    // validate tradespersonId if provided
    if (dto.visibility === 'PRIVATE' && !dto.tradespersonId) {
     throw new BadRequestException('tradespersonId must be provided for PRIVATE visibility');
    }

    if(dto.tradespersonId === user._id.toString()) {
      throw new BadRequestException('tradespersonId cannot be the same as the user');
    }

    if (dto.visibility === 'PRIVATE' && dto.tradespersonId) {
      const tradePerson = await this.tradePersonUserRepo.findById(dto.tradespersonId);
      if (!tradePerson) {
        throw new BadRequestException('Invalid tradespersonId');
      }
      const kycStatus = await this.tradePersonKycService.getKycStatus(tradePerson);
      const isKycComplete = Object.values(kycStatus).every(Boolean);
      if (!isKycComplete) {
        throw new BadRequestException('Tradesperson KYC is incomplete. Cannot assign private job.');
      }
      const kycProfile = await this.tradePersonKycService.getKycProfile(tradePerson);
      if (kycProfile.status !== 'APPROVED') {
        throw new BadRequestException('Tradesperson KYC is not approved. Cannot assign private job.');
      }
    }

    if(dto.preferredDate < new Date().toISOString()) {
      throw new BadRequestException('preferredDate cannot be in the past');
    }

    const payload: any = {
      jobType: new Types.ObjectId(dto.jobTypeId),
      title: dto.title,
      description: dto.description,
      budget: dto.budget,
      currency: dto.currency || 'NGN',
      preferredDate: dto.preferredDate ? new Date(dto.preferredDate) : undefined,
      preferredTime: dto.preferredTime,
      homeAddress: dto.homeAddress,
      location:
        dto.locationCoordinates?.length === 2
          ? { type: 'Point', coordinates: dto.locationCoordinates }
          : undefined,
      photos: dto.photos || [],
      visibility: dto.visibility || 'PUBLIC',
      tradespersonId: dto.tradespersonId && dto.visibility === 'PRIVATE' ? new Types.ObjectId(dto.tradespersonId) : undefined,
      createdBy: new Types.ObjectId(user._id),
    };

    // Business rule: preferredDate cannot be in the past
    if (payload.preferredDate) {
      const now = new Date();
      const preferred = new Date(payload.preferredDate);
      if (preferred.setHours(0, 0, 0, 0) < now.setHours(0, 0, 0, 0)) {
        throw new BadRequestException('preferredDate cannot be in the past');
      }
    }

    // Business rule: if visibility is PRIVATE, tradespersonId must be provided
    if (payload.visibility === 'PRIVATE' && !payload.tradespersonId) {
      throw new BadRequestException('tradespersonId must be provided for PRIVATE visibility');
    }

    const doc = await this.jobReqRepo.create(payload);

    if (payload.visibility === 'PRIVATE' && dto.tradespersonId) {
      const canNotify = await this.settingsChecker.canNotify(dto.tradespersonId, UserType.TRADESPERSON, 'jobUpdates');
      if (!canNotify) {
        this.logger.log(`Skipping JOB_MATCHED notification for ${dto.tradespersonId}: jobUpdates disabled`);
      } else {
        await this.notificationService.create({
          userId: dto.tradespersonId,
          userType: UserType.TRADESPERSON,
          type: 'JOB_MATCHED',
          title: 'New job matched for you',
          message: `A new private job "${doc.title}" has been matched to you.`,
          data: {
            jobRequestId: doc._id.toString(),
            screen: 'JobDetails',
          },
        });
      }
    }

    if (payload.visibility === 'PUBLIC' && doc.location?.coordinates?.length === 2) {
      const radiusKm = this.configService.get<number>('serviceRadiusKm') || 10;
      const maxDistanceMeters = radiusKm * 1000;
      const nearbyKycProfiles = await this.tradePersonKycRepo.findNearLocationWithUser(
        doc.location.coordinates,
        maxDistanceMeters,
      );

      for (const kycProfile of nearbyKycProfiles) {
        const tradePerson = (kycProfile as any).user;
        if (!tradePerson || tradePerson.deletedAt) continue;
        const tradePersonMainTradeId =
          tradePerson.mainTradeCategory?._id?.toString() ||
          tradePerson.mainTradeCategory?.toString();
        if (tradePersonMainTradeId !== doc.jobType.toString()) continue;

        const canNotify = await this.settingsChecker.canNotify(
          tradePerson._id.toString(),
          UserType.TRADESPERSON,
          'jobUpdates',
        );
        if (!canNotify) continue;

        await this.notificationService.create({
          userId: tradePerson._id.toString(),
          userType: UserType.TRADESPERSON,
          type: 'JOB_MATCHED',
          title: 'New job matched for you',
          message: `A new job "${doc.title}" matching your trade has been posted near you.`,
          data: {
            jobRequestId: doc._id.toString(),
            screen: 'JobDetails',
          },
        });
      }
    }

    return this.mapJobRequestToDto(doc);
  }

  async listForUser(user: any, pageOptions: PageOptions, search?: string): Promise<PaginatedResponse<JobRequestResponseDto[]>> {
    const query: any = {};
    if (search) query['title'] = { $regex: search, $options: 'i' };
    if (user.userType === UserType.TRADESPERSON) {
      const privateAssignedFilter = {
        visibility: 'PRIVATE',
        tradespersonId: new Types.ObjectId(user._id),
      };

      // Check if the trade person has disabled location sharing
      const shareLocation = await this.settingsChecker.hasPrivacy(user._id, UserType.TRADESPERSON, 'shareLocation');

      let kycLocation: { type: 'Point'; coordinates: [number, number] } | null = null;
      let additionalServiceAreas: { type: 'Point'; coordinates: [number, number] }[] = [];
      if (shareLocation) {
        try {
          const kycProfile = await this.tradePersonKycService.getKycProfile(user as any);
          kycLocation = kycProfile?.location || null;
          additionalServiceAreas = (kycProfile?.serviceAreas || [])
            .map((area: any) => area?.location)
            .filter((loc: any) => loc?.coordinates?.length === 2);
        } catch {
          kycLocation = null;
          additionalServiceAreas = [];
        }
      }

      const allServiceLocations = [
        ...(kycLocation?.coordinates?.length === 2 ? [kycLocation] : []),
        ...additionalServiceAreas,
      ];

      if (allServiceLocations.length > 0) {
        const radiusKm = this.configService.get<number>('serviceRadiusKm') || 10;
        const maxDistanceMeters = radiusKm * 1000;
        const earthRadiusMeters = 6378100;
        const radiusInRadians = maxDistanceMeters / earthRadiusMeters;

        const publicGeoFilters = allServiceLocations.map((loc) => ({
          location: {
            $geoWithin: {
              $centerSphere: [loc.coordinates, radiusInRadians],
            },
          },
        }));

        query['$or'] = [
          privateAssignedFilter,
          {
            visibility: 'PUBLIC',
            $or: publicGeoFilters,
          },
        ];
      } else {
        // If no service location is configured, tradesperson should only see jobs explicitly assigned to them.
        query['$or'] = [privateAssignedFilter];
      }
    } else {
      query['createdBy'] = new Types.ObjectId(user._id);
    }

    const paged = await this.jobReqRepo.findPaged(query, pageOptions, undefined, { createdAt: -1 });
    const mapped = new PaginatedResponse<JobRequestResponseDto[]>();
    mapped.page = paged.page;
    mapped.size = paged.size;
    mapped.pageTotal = paged.pageTotal;
    mapped.hasNext = paged.hasNext;
    mapped.hasPrevious = paged.hasPrevious;
    mapped.data = (paged.data || []).map((it: any) => this.mapJobRequestToDto(it));
    return mapped;
  }

  async adminList(pageOptions: PageOptions, search?: string): Promise<PaginatedResponse<JobRequestResponseDto[]>> {
    const query: any = {};
    if (search) query['title'] = { $regex: search, $options: 'i' };
    const paged = await this.jobReqRepo.findPaged(query, pageOptions, undefined, { createdAt: -1 });
    const mapped = new PaginatedResponse<JobRequestResponseDto[]>();
    mapped.page = paged.page;
    mapped.size = paged.size;
    mapped.pageTotal = paged.pageTotal;
    mapped.hasNext = paged.hasNext;
    mapped.hasPrevious = paged.hasPrevious;
    mapped.data = (paged.data || []).map((it: any) => this.mapJobRequestToDto(it));
    return mapped;
  }
}
