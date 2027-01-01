const mongoose = require('mongoose');
const { DEFAULT_WAIVER_TEMPLATE } = require('../utils/waiver');
const { syncEventShadow } = require('../services/event-shadow.service');
const { applySmokeTestSchema } = require('../utils/smoke-test-schema');
const logger = require('../utils/logger');
const { recordSyncFailureInBackground } = require('../services/sync-failure.service');

const eventSchema = new mongoose.Schema(
  {
    organizerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true
    },
    // Optional series provenance. Historical and non-series events keep these fields
    // absent. A generated monthly edition carries the complete identity and a frozen
    // template snapshot, so later template changes cannot rewrite its rules.
    seriesKey: { type: String, trim: true, lowercase: true, maxlength: 80, default: null },
    seriesYear: { type: Number, min: 2000, max: 3000, default: null },
    seriesMonth: { type: Number, min: 1, max: 12, default: null },
    seriesTemplateVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ActiveQuestTemplateVersion',
      default: null,
      immutable: true
    },
    generatedFromKey: { type: String, trim: true, maxlength: 160, default: '', immutable: true },
    seriesSnapshot: { type: mongoose.Schema.Types.Mixed, default: null, immutable: true },
    seriesSchedule: { type: mongoose.Schema.Types.Mixed, default: null, immutable: true },
    seriesGeneratedAt: { type: Date, default: null, immutable: true },
    seriesGeneratedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, immutable: true },
    seriesAdminOverrides: {
      type: [{
        actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        reason: { type: String, required: true, trim: true, maxlength: 500 },
        effectiveAt: { type: Date, required: true },
        changes: { type: mongoose.Schema.Types.Mixed, required: true }
      }],
      default: []
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    referenceCode: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      immutable: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150
    },
    shortTitle: {
      type: String,
      trim: true,
      maxlength: 80,
      default: ''
    },
    // One-line hero copy. When empty the public page uses the description's first sentence.
    tagline: {
      type: String,
      trim: true,
      maxlength: 140,
      default: ''
    },
    // Organiser-authored FAQ. When empty the public page generates answers from event settings.
    faqItems: {
      type: [
        {
          question: { type: String, trim: true, maxlength: 160 },
          answer: { type: String, trim: true, maxlength: 1000 }
        }
      ],
      default: []
    },
    organiserName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000
    },
    eventDetailsMarkdown: {
      type: String,
      trim: true,
      maxlength: 20000,
      default: ''
    },
    status: {
      type: String,
      enum: ['draft', 'pending_review', 'published', 'closed', 'archived'],
      default: 'draft'
    },
    eventType: {
      type: String,
      enum: ['virtual', 'onsite', 'hybrid']
    },
    eventTypesAllowed: {
      type: [
        {
          type: String,
          enum: ['virtual', 'onsite', 'hybrid']
        }
      ],
      default: []
    },
    raceDistances: {
      type: [
        {
          type: String,
          trim: true,
          maxlength: 30
        }
      ],
      default: []
    },
    raceCategories: {
      type: [
        {
          categoryId: { type: String, trim: true, maxlength: 80 },
          name: { type: String, trim: true, maxlength: 100 },
          type: {
            type: String,
            enum: ['distance', 'challenge', 'open', 'other'],
            default: 'distance'
          },
          distanceLabel: { type: String, trim: true, maxlength: 30 },
          distanceKm: { type: Number, min: 0, default: null },
          targetSteps: { type: Number, min: 0, max: 1000000000, default: null },
          slots: { type: Number, min: 0, default: null },
          // Slots taken. Incremented inside the same atomic update that enforces the
          // `slots` bound, so the check and the claim cannot come apart. Deliberately has
          // no default: an absent value means "never tracked" and is read as zero, which
          // keeps categories created before this existed working untouched.
          reserved: { type: Number, min: 0 },
          cutoffTime: { type: String, trim: true, maxlength: 80, default: '' },
          ageGroup: { type: String, trim: true, maxlength: 80, default: '' },
          rewardsDescription: { type: String, trim: true, maxlength: 500, default: '' }
        }
      ],
      default: []
    },
    registrationOpenAt: Date,
    registrationCloseAt: Date,
    // Whether someone without a HelloRun account may register for this event.
    // Off unless an organiser turns it on: guest entries cannot submit results, earn
    // badges or receive certificates until they are claimed, so it is a deliberate
    // trade the organiser makes, not a default.
    allowGuestRegistration: { type: Boolean, default: false },
    // Whether a full category offers a waitlist instead of a dead end. Off by default: a
    // list the organiser never works through is worse than an honest "full", because it
    // reads as a queue that is moving.
    waitlistEnabled: { type: Boolean, default: false },
    // How long a promoted person has to complete their registration before the slot is
    // released to the next in line. An offer holds a real slot, so this cannot be
    // unbounded — an unclaimed offer would take capacity out of circulation for good.
    waitlistOfferHours: { type: Number, min: 1, max: 336, default: 48 },
    // Organiser-defined questions on the registration form.
    //
    // A deliberate subset of the form-builder spec: a short answer, a pick from a list, or
    // an extra agreement. That covers what the spec's own examples actually need — meal
    // option, transport, wave, running club — without the fourteen field types, conditional
    // routing and file upload it asks for on the basis of reusing a builder that does not
    // exist here. See services/custom-questions.service.js.
    customQuestions: {
      type: [
        {
          // Stable across label edits, so answers already given stay attached.
          questionId: { type: String, trim: true, maxlength: 40, required: true },
          label: { type: String, trim: true, maxlength: 160, required: true },
          type: {
            type: String,
            enum: ['short_text', 'dropdown', 'single_choice', 'checkbox_agreement'],
            default: 'short_text'
          },
          required: { type: Boolean, default: false },
          options: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
          helpText: { type: String, trim: true, maxlength: 200, default: '' }
        }
      ],
      default: []
    },

    // Whether a registration may be handed to somebody else. Off by default.
    //
    // The policy deliberately stops at the person. A transfer moves who is running; it
    // never moves, refunds or re-charges money, because deciding that on the organiser's
    // behalf is exactly what the cancellation flow already refuses to do. Whatever was
    // paid stays with the registration, and the two people settle between themselves.
    transfersEnabled: { type: Boolean, default: false },
    // Last moment a transfer may complete. Null falls back to registrationCloseAt, and
    // failing that the event start — a transfer after the gun is meaningless.
    transferDeadlineAt: { type: Date, default: null },
    // Whether the organiser has to agree. On by default: handing over a paid entry is the
    // sort of thing an organiser usually wants to see.
    transferRequiresApproval: { type: Boolean, default: true },

    // Per-size race-kit stock.
    //
    // Kept here in Mongo rather than in the Postgres `race_kits` table: that table's
    // quantity_available/quantity_reserved pair has never been written by anything but the
    // insert that creates the row, so building on it would mean adopting a counter nothing
    // maintains. This mirrors `raceCategories.reserved` instead, which is a counter that is
    // already proven under an atomic claim.
    //
    // Empty means the organiser is not tracking sizes, and everything behaves as before.
    kitInventory: {
      type: [
        {
          size: { type: String, trim: true, uppercase: true, maxlength: 12, required: true },
          // How many exist. Zero is meaningful — a size that is offered but sold out.
          stock: { type: Number, min: 0, default: 0 },
          // How many have been handed over. Deliberately has no default, for the same
          // reason as `raceCategories.reserved`: absent means "never tracked", reads as
          // zero, and leaves rows written before this existed untouched.
          released: { type: Number, min: 0 }
        }
      ],
      default: []
    },
    // Whether a participant must choose a size when registering. Off unless the organiser
    // turns it on: an event with no shirt should not ask.
    kitSizeRequired: { type: Boolean, default: false },
    publicListingAvailableAt: {
      type: Date,
      default: null
    },
    autoEmailPromotionEnabled: {
      type: Boolean,
      default: false
    },
    autoEmailPromotionStatus: {
      type: String,
      enum: ['disabled', 'pending', 'sending', 'completed', 'partial', 'failed'],
      default: 'disabled',
      index: true
    },
    autoEmailPromotionScheduledAt: {
      type: Date,
      default: null
    },
    autoEmailPromotionClaimedAt: {
      type: Date,
      default: null
    },
    autoEmailPromotionCompletedAt: {
      type: Date,
      default: null
    },
    autoEmailPromotionCampaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EventPromotion',
      default: null
    },
    autoEmailPromotionAttemptCount: {
      type: Number,
      min: 0,
      default: 0
    },
    autoEmailPromotionLastError: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    homeFeatured: {
      type: Boolean,
      default: false,
      index: true
    },
    homeFeaturedRank: {
      type: Number,
      min: 0,
      default: null
    },
    homeFeaturedUntil: {
      type: Date,
      default: null
    },
    eventStartAt: Date,
    eventEndAt: Date,
    venueName: {
      type: String,
      trim: true,
      maxlength: 150
    },
    awardingAt: { type: Date, default: null },
    awardingVenue: { type: String, trim: true, maxlength: 150, default: '' },
    venueAddress: {
      type: String,
      trim: true,
      maxlength: 300
    },
    city: {
      type: String,
      trim: true,
      maxlength: 100
    },
    province: {
      type: String,
      trim: true,
      maxlength: 100
    },
    country: {
      type: String,
      trim: true,
      maxlength: 100
    },
    geo: {
      lat: Number,
      lng: Number
    },
    onsiteCheckinWindows: [
      {
        startAt: Date,
        endAt: Date
      }
    ],
    virtualWindow: {
      startAt: Date,
      endAt: Date
    },
    proofTypesAllowed: {
      type: [
        {
          type: String,
          enum: ['running_app_sync', 'gps', 'photo', 'manual']
        }
      ],
      default: []
    },
    requireActivityScreenshot: { type: Boolean, default: false },
    requireTrackingAppDevice: { type: Boolean, default: false },
    suppressDailyGuidance: { type: Boolean, default: false },
    virtualCompletionMode: {
      type: String,
      enum: ['single_activity', 'accumulated_activity', 'accumulated_distance'],
      default: 'single_activity'
    },
    challengeMetrics: {
      type: [{ type: String, enum: ['distance', 'steps'] }],
      default: ['distance']
    },
    primaryChallengeMetric: {
      type: String,
      enum: ['distance', 'steps'],
      default: 'distance'
    },
    targetSteps: {
      type: Number,
      min: 1,
      max: 1000000000,
      default: null
    },
    targetDistanceKm: {
      type: Number,
      min: 0,
      default: null
    },
    minimumActivityDistanceKm: {
      type: Number,
      min: 0,
      default: null
    },
    acceptedRunTypes: {
      type: [
        {
          type: String,
          enum: ['run', 'walk', 'hike', 'trail_run', 'treadmill']
        }
      ],
      default: []
    },
    finalSubmissionDeadlineAt: {
      type: Date,
      default: null
    },
    milestoneDistancesKm: {
      type: [
        {
          type: Number,
          min: 0
        }
      ],
      default: []
    },
    recognitionMode: {
      type: String,
      enum: ['completion_only', 'completion_with_optional_ranking'],
      default: 'completion_only'
    },
    leaderboardMode: {
      type: String,
      enum: ['finishers', 'top_metric', 'finishers_and_top_metric', 'top_distance', 'finishers_and_top_distance'],
      default: 'finishers'
    },
    feeMode: {
      type: String,
      enum: ['free', 'paid'],
      default: 'free'
    },
    feeAmount: {
      type: Number,
      min: 0,
      default: null
    },
    feeCurrency: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 3,
      default: 'PHP'
    },
    paymentQrImageUrl: {
      type: String,
      trim: true,
      default: ''
    },
    paymentQrImageKey: {
      type: String,
      trim: true,
      default: ''
    },
    paymentAccountName: {
      type: String,
      trim: true,
      maxlength: 160,
      default: ''
    },
    paymentInstructions: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    },
    // Account numbers. Never selected by default, so no page, list, or export can include
    // them by accident. Read only through src/services/registration-payment.service.js.
    paymentMethods: {
      type: [
        {
          _id: false,
          code: { type: String, required: true, trim: true, lowercase: true, match: /^[a-z0-9_]{2,30}$/ },
          label: { type: String, required: true, trim: true, maxlength: 60 },
          payeeName: { type: String, trim: true, maxlength: 160, default: '' },
          accountNumber: { type: String, trim: true, maxlength: 40, default: '' },
          qrImageKey: { type: String, trim: true, maxlength: 400, default: '' },
          isEnabled: { type: Boolean, default: true },
          sortOrder: { type: Number, default: 0 }
        }
      ],
      default: undefined,
      select: false
    },
    digitalBadgeEnabled: {
      type: Boolean,
      default: false
    },
    digitalCertificateEnabled: {
      type: Boolean,
      default: true
    },
    participationCertificateEnabled: { type: Boolean, default: false },
    noActivityCertificateEnabled: { type: Boolean, default: false },
    requiredRegistrationFields: {
      type: [{ type: String, enum: ['mobile', 'department', 'position', 'preferred_fitness_app', 'leaderboard_consent'] }],
      default: []
    },
    awardSettings: {
      rankingBasis: {
        type: String,
        enum: ['unconfirmed', 'highest_distance', 'highest_elevation', 'first_to_50k', 'manual'],
        default: 'unconfirmed'
      },
      autoSelectTopFinishers: { type: Boolean, default: false },
      topFinisherCount: { type: Number, min: 0, max: 100, default: 3 }
    },
    leaderboardRecognitionEnabled: {
      type: Boolean,
      default: true
    },
    // 'system': entries that pass HelloRun's checks are auto-approved (default, and how
    // every event behaved before this existed). 'manual': the organizer reviews everything.
    // two_step: co-organizers check receipts, and only the event owner or an admin confirms them.
    paymentApprovalMode: {
      type: String,
      enum: ['single', 'two_step'],
      default: 'single'
    },
    // Remind runners about unpaid orders after 24 hours and close them after 72 hours.
    closeUnpaidOrders: { type: Boolean, default: false },
    // Registered runners can buy packages with physical items, and are told about them by email.
    merchOffersEnabled: { type: Boolean, default: false },
    // Runners who registered before this are offered merch by send-merch-offer.js only.
    merchOffersEnabledAt: { type: Date, default: null },
    // Garment measurements for every shirt package. Shown only when complete; see getShirtSizeChart.
    shirtSizeChart: {
      type: [
        {
          _id: false,
          size: { type: String, trim: true, uppercase: true, maxlength: 12, required: true },
          chestInches: { type: Number, min: 0, default: null },
          lengthInches: { type: Number, min: 0, default: null }
        }
      ],
      default: []
    },
    submissionReviewMode: {
      type: String,
      enum: ['system', 'manual'],
      default: 'system'
    },
    leaderboardSettings: {
      enabled: {
        type: Boolean,
        default: true
      },
      type: {
        type: String,
        enum: ['race_result', 'accumulated_challenge'],
        default: 'race_result'
      },
      rankingBasis: {
        type: String,
        enum: ['fastest_time', 'highest_verified_distance', 'highest_verified_steps'],
        default: 'fastest_time'
      },
      visibility: {
        type: String,
        enum: ['public', 'registered_only', 'private_until_published'],
        default: 'public'
      },
      showPending: {
        type: Boolean,
        default: false
      },
      showHighestStepsCard: {
        type: Boolean,
        default: false
      },
      showHighestElevationCard: {
        type: Boolean,
        default: false
      },
      showMostConsistentCard: {
        type: Boolean,
        default: false
      },
      publicRankCutoff: {
        type: Number,
        min: 0,
        max: 1000,
        default: 0
      },
      hideFlagged: {
        type: Boolean,
        default: true
      },
      nameDisplayMode: {
        type: String,
        enum: ['full_name', 'first_name_last_initial', 'display_name', 'anonymous_runner_id'],
        default: 'first_name_last_initial'
      },
      visibleColumns: {
        type: [
          {
            type: String,
            enum: ['rank', 'runner', 'category', 'department', 'distance', 'elevation', 'activities', 'steps', 'time', 'pace', 'status']
          }
        ],
        default: ['rank', 'runner', 'category', 'distance', 'time', 'pace', 'status']
      }
    },
    physicalRewardsEnabled: {
      type: Boolean,
      default: false
    },
    physicalRewardMedalEnabled: {
      type: Boolean,
      default: false
    },
    physicalRewardMedalAmount: {
      type: Number,
      min: 0,
      default: null
    },
    physicalRewardShirtEnabled: {
      type: Boolean,
      default: false
    },
    physicalRewardShirtAmount: {
      type: Number,
      min: 0,
      default: null
    },
    physicalRewardPatchEnabled: {
      type: Boolean,
      default: false
    },
    physicalRewardPatchAmount: {
      type: Number,
      min: 0,
      default: null
    },
    physicalRewardTowelEnabled: {
      type: Boolean,
      default: false
    },
    physicalRewardTowelAmount: {
      type: Number,
      min: 0,
      default: null
    },
    physicalRewardFinisherKitEnabled: {
      type: Boolean,
      default: false
    },
    physicalRewardFinisherKitAmount: {
      type: Number,
      min: 0,
      default: null
    },
    physicalRewardOtherItems: {
      type: [
        {
          name: { type: String, trim: true, maxlength: 80 },
          amount: { type: Number, min: 0, default: null }
        }
      ],
      default: []
    },
    physicalRewardsDescription: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    },
    physicalRewardsClaimingNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    },
    pricingMode: {
      type: String,
      enum: [
        'free',
        'distance_based',
        'customized_options',
        'distance_based_period',
        'customized_options_period',
        'package_period',
        // Legacy values kept readable during migration.
        'same_fee',
        'per_distance',
        'per_distance_period'
      ],
      default: 'free'
    },
    distancePricing: {
      type: [
        {
          categoryId: { type: String, trim: true, maxlength: 80, default: '' },
          distance: { type: String, trim: true, maxlength: 30 },
          amount: { type: Number, min: 0, default: null },
          earlyBirdAmount: { type: Number, min: 0, default: null },
          regularAmount: { type: Number, min: 0, default: null },
          lateAmount: { type: Number, min: 0, default: null }
        }
      ],
      default: []
    },
    pricingPeriods: {
      type: [
        {
          label: { type: String, trim: true, maxlength: 60 },
          code: {
            type: String,
            enum: ['early_bird', 'regular', 'late', 'custom'],
            default: 'custom'
          },
          startAt: { type: Date, default: null },
          endAt: { type: Date, default: null }
        }
      ],
      default: []
    },
    customizedOptions: {
      type: [
        {
          shortDescription: { type: String, trim: true, maxlength: 160 },
          amount: { type: Number, min: 0, default: null }
        }
      ],
      default: []
    },
    suggestedEventFee: {
      type: Number,
      min: 0,
      default: 0
    },
    finalEventFee: {
      type: Number,
      min: 0,
      default: null
    },
    registrationPackages: {
      type: [
        {
          packageId: { type: String, trim: true, maxlength: 80 },
          name: { type: String, trim: true, maxlength: 100 },
          includedItems: {
            medal: { type: Boolean, default: false },
            shirt: { type: Boolean, default: false },
            towel: { type: Boolean, default: false },
            patch: { type: Boolean, default: false },
            finisherKit: { type: Boolean, default: false },
            otherItemNames: {
              type: [{ type: String, trim: true, maxlength: 80 }],
              default: []
            }
          },
          pricingPeriods: {
            type: [
              {
                label: { type: String, trim: true, maxlength: 60 },
                code: {
                  type: String,
                  enum: ['early_bird', 'regular', 'late', 'custom'],
                  default: 'custom'
                },
                startAt: { type: Date, default: null },
                endAt: { type: Date, default: null },
                amount: { type: Number, min: 0, default: null }
              }
            ],
            default: []
          },
          notes: { type: String, trim: true, maxlength: 500, default: '' },
          // Optional product photo shown on the public bundle card (R2 URL).
          imageUrl: { type: String, trim: true, maxlength: 1000, default: '' },
          isEnabled: { type: Boolean, default: true },
          shirtSizes: { type: [{ type: String, trim: true, uppercase: true, maxlength: 12 }], default: [] },
          // Set only for packages with physical items. See src/utils/package-shipping.js.
          shippingRule: { type: String, enum: ['', 'when_ready', 'after_finish_or_deadline'], default: '' }
        }
      ],
      default: []
    },
    deliveryFeeEnabled: {
      type: Boolean,
      default: false
    },
    deliveryFeeAmount: {
      type: Number,
      min: 0,
      default: null
    },
    deliveryFeeDescription: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    requiresDeliveryAddress: {
      type: Boolean,
      default: false
    },
    requiresPhilippineDeliveryAddress: {
      type: Boolean,
      default: false
    },
    internationalRunnersAllowed: {
      type: Boolean,
      default: true
    },
    claimingMethod: {
      type: String,
      enum: ['delivery', 'pickup', 'both'],
      default: 'delivery'
    },
    specialRewardBenefits: {
      type: [
        {
          title: { type: String, trim: true, maxlength: 100 },
          description: { type: String, trim: true, maxlength: 500, default: '' },
          validUntil: { type: Date, default: null },
          appliesToPackageNames: {
            type: [{ type: String, trim: true, maxlength: 100 }],
            default: []
          }
        }
      ],
      default: []
    },
    // Optional merchandise offered after verified completion. It is not a registration
    // package: it never adds a choice or a price to sign-up. `orderingState` keeps the public
    // card in preview until the shop can actually take the order.
    finisherMerchandise: {
      enabled: { type: Boolean, default: false },
      name: { type: String, trim: true, maxlength: 100, default: '' },
      priceAmount: { type: Number, min: 0, default: null },
      currency: { type: String, trim: true, uppercase: true, maxlength: 3, default: 'PHP' },
      description: { type: String, trim: true, maxlength: 500, default: '' },
      includedItems: {
        type: [{ type: String, trim: true, maxlength: 100 }],
        default: []
      },
      shippingNote: { type: String, trim: true, maxlength: 200, default: '' },
      imageItems: {
        type: [
          {
            url: { type: String, trim: true, maxlength: 1000 },
            key: { type: String, trim: true, maxlength: 500, default: '' },
            alt: { type: String, trim: true, maxlength: 200, default: '' }
          }
        ],
        default: []
      },
      orderingState: { type: String, enum: ['preview', 'open'], default: 'preview' },
      // Shown as a "Coming soon" list instead of the single name and price while in preview.
      previewItems: {
        type: [
          {
            _id: false,
            name: { type: String, trim: true, maxlength: 100, required: true },
            priceAmount: { type: Number, min: 0, required: true },
            description: { type: String, trim: true, maxlength: 200, default: '' },
            shippingNote: { type: String, trim: true, maxlength: 200, default: '' }
          }
        ],
        default: []
      },
      previewNote: { type: String, trim: true, maxlength: 500, default: '' },
      openNote: { type: String, trim: true, maxlength: 500, default: '' },
      productId: { type: String, trim: true, maxlength: 64, default: '' }
    },
    bannerImageUrl: {
      type: String,
      trim: true
    },
    logoUrl: {
      type: String,
      trim: true
    },
    badgeImageUrl: {
      type: String,
      trim: true
    },
    posterImageUrl: {
      type: String,
      trim: true
    },
    // Search and link-preview wording. Empty means the page title and the opening of the
    // description are used.
    seoTitle: { type: String, trim: true, maxlength: 120, default: '' },
    metaDescription: { type: String, trim: true, maxlength: 200, default: '' },
    // Lets a virtual event publish Event structured data with a virtual location.
    virtualEventSchema: { type: Boolean, default: false },
    // Landscape 1200 x 630 image used only for link previews.
    socialImageUrl: {
      type: String,
      trim: true
    },
    // Photo without lettering behind the event page title. The phone crop is optional.
    heroPhoto: {
      wideUrl: { type: String, trim: true, maxlength: 1000, default: '' },
      phoneUrl: { type: String, trim: true, maxlength: 1000, default: '' }
    },
    galleryImageUrls: {
      type: [
        {
          type: String,
          trim: true
        }
      ],
      default: []
    },
    bibSettings: {
      enabled: { type: Boolean, default: false },
      releaseStatus: {
        type: String,
        enum: ['disabled', 'draft', 'releasing', 'released'],
        default: 'disabled'
      },
      releasedDesignVersionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'RaceBibDesign',
        default: null
      },
      releasedVersion: { type: Number, min: 1, default: null },
      releasedAt: { type: Date, default: null },
      virtualRange: {
        start: { type: Number, min: 1, max: 9999999, default: 1 },
        end: { type: Number, min: 1, max: 9999999, default: 999999 }
      },
      onsiteRange: {
        start: { type: Number, min: 1, max: 9999999, default: null },
        end: { type: Number, min: 1, max: 9999999, default: null }
      }
    },
    waiverTemplate: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20000,
      default: DEFAULT_WAIVER_TEMPLATE
    },
    waiverVersion: {
      type: Number,
      default: 1,
      min: 1
    },
    isPersonalRecord: {
      type: Boolean,
      default: false,
      index: true
    },
    isTestData: {
      type: Boolean,
      default: false
    },
    excludeFromSitemap: {
      type: Boolean,
      default: false
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true
    },
    deletedAt: {
      type: Date,
      default: null
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    deleteReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    submittedForReviewAt: {
      type: Date,
      default: null
    },
    approvedAt: {
      type: Date,
      default: null
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    approvalSource: {
      type: String,
      enum: ['', 'admin', 'auto'],
      default: ''
    },
    autoApprovedAt: {
      type: Date,
      default: null
    },
    autoApprovalRuleVersion: {
      type: String,
      trim: true,
      maxlength: 120,
      default: ''
    },
    archivedAt: {
      type: Date,
      default: null
    },
    archivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    archiveReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    adminNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

eventSchema.index({ status: 1 });
eventSchema.index({ eventStartAt: 1 });
eventSchema.index({ organizerId: 1, createdAt: -1 });
eventSchema.index({ status: 1, eventStartAt: 1, createdAt: -1 });
eventSchema.index({ organizerId: 1, status: 1, eventStartAt: -1 });
eventSchema.index({ status: 1, isDeleted: 1, updatedAt: -1 });
eventSchema.index({ organizerId: 1, status: 1, isDeleted: 1 });
eventSchema.index({ status: 1, isDeleted: 1, isPersonalRecord: 1, eventStartAt: 1, createdAt: -1 });
eventSchema.index({ status: 1, isDeleted: 1, isPersonalRecord: 1, registrationCloseAt: 1, eventStartAt: 1 });
eventSchema.index({ status: 1, isDeleted: 1, eventType: 1, createdAt: -1 });
eventSchema.index({ status: 1, isDeleted: 1, isPersonalRecord: 1, publicListingAvailableAt: 1 });
eventSchema.index({ status: 1, autoEmailPromotionEnabled: 1, autoEmailPromotionStatus: 1, autoEmailPromotionScheduledAt: 1 });
eventSchema.index({ status: 1, isDeleted: 1, isPersonalRecord: 1, homeFeatured: 1, homeFeaturedRank: 1, eventStartAt: 1 });
eventSchema.index(
  { seriesKey: 1, seriesYear: 1, seriesMonth: 1 },
  {
    unique: true,
    partialFilterExpression: { seriesKey: { $type: 'string' } },
    name: 'unique_series_month_edition'
  }
);
applySmokeTestSchema(eventSchema);

eventSchema.pre('validate', function validateSeriesProvenance(next) {
  const values = [
    this.seriesKey,
    this.seriesYear,
    this.seriesMonth,
    this.seriesTemplateVersionId,
    this.generatedFromKey,
    this.seriesSnapshot,
    this.seriesSchedule,
    this.seriesGeneratedAt,
    this.seriesGeneratedBy
  ];
  const hasAnySeriesValue = values.some((value) => value !== null && value !== undefined && value !== '');
  if (!hasAnySeriesValue) return next();

  const hasCompleteSeriesIdentity = Boolean(
    this.seriesKey &&
    this.seriesYear &&
    this.seriesMonth &&
    this.seriesTemplateVersionId &&
    this.generatedFromKey &&
    this.seriesSnapshot &&
    this.seriesSchedule &&
    this.seriesGeneratedAt &&
    this.seriesGeneratedBy
  );
  if (!hasCompleteSeriesIdentity) {
    this.invalidate('seriesKey', 'Series editions require complete identity, template, snapshot, and generation provenance.');
  }
  if (this.isNew && this.seriesKey && this.status !== 'draft') {
    this.invalidate('status', 'New series editions must start as drafts.');
  }
  next();
});

function shouldSyncSupabase() {
  return Boolean(process.env.DATABASE_URL);
}

function syncEventShadowInBackground(doc) {
  if (!shouldSyncSupabase() || !doc || !doc._id) {
    return;
  }

  syncEventShadow(doc, { operation: 'live_sync' }).catch((error) => {
    logger.error('Supabase event shadow sync failed:', {
      eventId: String(doc._id),
      error: error?.message || String(error)
    });
    recordSyncFailureInBackground('event', String(doc._id), error, { operation: 'live_sync' });
  });
}

eventSchema.post('save', function (doc) {
  syncEventShadowInBackground(doc);
});

eventSchema.plugin(require('./plugins/leaderboard-dirty.plugin'), { kind: 'event' });

module.exports = mongoose.models.Event || mongoose.model('Event', eventSchema);
