// Types only, so client components may use this file with `import type`.
// Never hand-write an interface for backend data: add an alias to a spec schema here.
import type { components, operations } from "./generated/schema";

export type Schemas = components["schemas"];
export type Operations = operations;

// The names the UI uses. Each one points at a spec schema: add a line here, never an interface.
export type Post = Schemas["PostResponseDto"]; // an event; not called Event, which is the DOM type
export type Club = Schemas["ClubDto"];
export type MiniUser = Schemas["MiniUser"];
export type UserInfo = Schemas["UserInfoDto"];
export type BaseLocation = Schemas["BaseLocation"];
export type Interest = Schemas["Interest"];
export type Currency = Schemas["Currency"];
export type PostFees = Schemas["PostFeeResponseDto"];
export type StripePaymentSheet = Schemas["StripePaymentSheet"];
export type SuccessResult = Schemas["SuccessDto"];
export type ParticipantStatus = Post["currentUserStatus"];
export type ParticipantRole = NonNullable<Post["currentUserRole"]>;
export type ArrivalStatus = NonNullable<Post["currentUserArrivalStatus"]>;
export type EventStatus = Post["status"];
export type Accessibility = Post["accessibility"];
export type ClubMemberRole = NonNullable<Club["currentUserRole"]>;
export type ClubPermissions = Club["permissions"];
/** Who may share events and clubs into an entity's chat (ticket 3.5). */
export type ChatSharePermission = NonNullable<Post["chatSharePermission"]>;
export type UserRole = MiniUser["userRole"];
export type Activity = Schemas["ActivityDto"]; // one row of the friends feed
export type ActivityType = Activity["activityType"];
export type PostSort = NonNullable<OperationQuery<"getAllPosts">["sortBy"]>;

// Badges (profile).
export type Badge = Schemas["Badge"];
export type BadgeTask = Schemas["BadgeTask"];
export type BadgeSupply = Schemas["BadgeSupplyDto"];

// Club membership tiers (member side).
export type ClubTier = Schemas["ClubTierDto"];
export type ClubTierBenefit = Schemas["ClubTierBenefitDto"];
export type ClubSubscription = Schemas["ClubSubscriptionDto"];
export type ClubSubscriptionStatus = ClubSubscription["status"];
export type ClubTierFees = Schemas["ClubTierFeeResponseDto"];
export type SubscriptionCheckout = Schemas["SubscriptionCheckoutDto"];
export type TierPriceChange = Schemas["AlertBodyTierPriceChanged"];
export type SubscriptionTiming = NonNullable<OperationQuery<"subscribeMemberToTier">["timing"]>;

// Club people (the members list and the join requests, ticket 4.2).
export type ExtendedMiniUserForClub = Schemas["ExtendedMiniUserForClub"];
export type ClubMemberType = ExtendedMiniUserForClub["type"];
export type ClubJoinRequest = Schemas["ClubJoinRequestDto"];

// Event people (participants, join requests, the waitlist).
export type ExtendedMiniUser = Schemas["ExtendedMiniUser"];
export type ParticipantType = ExtendedMiniUser["type"];
export type LocationStatus = ExtendedMiniUser["locationStatus"];
export type MiniEventTicket = Schemas["MiniEventTicketDto"];
export type EventJoinRequest = Schemas["JoinRequestDto"];
export type ParticipantArrivals = Schemas["UpdateParticipantArrivalsDto"];

/** Someone removed and banned from one event or club, with when it happened (ticket 3.4). */
export type BannedUser = Schemas["BannedUserDto"];
// Reviews: the rating flow after an event, and a person's reputation (ticket 3.6).
export type EventRating = Schemas["RatingDto"];
export type ParticipationRating = Schemas["ParticipationRatingDto"];
export type ReceivedEventRating = Schemas["RatingResponseDto"];
export type ReceivedParticipationRating = Schemas["ParticipationRatingResponseDto"];

// Multi-ticketing.
export type EventTicket = Schemas["EventTicketDto"];
export type TicketCart = Schemas["TicketCartDto"];
export type TicketCartItem = Schemas["TicketCartItemDto"];
export type TicketFeeResponse = Schemas["TicketFeeResponseDto"];
export type TicketOrder = Schemas["TicketOrder"];
export type TicketOrderLine = Schemas["TicketOrderLine"];
export type CheckoutHoldRelease = Schemas["CheckoutHoldReleaseDto"];

// App config (/app/config).
export type ClientConfig = Schemas["ClientConfigDto"];
export type OffPlatformLinks = Schemas["OffPlatformLinks"];
export type OffPlatformLinkRule = Schemas["OffPlatformLinkRule"];

// Reports (ticket 2.5).
export type Report = Schemas["ReportDto"];
export type ReportType = Report["reportType"];

/** An operation's query parameters, for service function signatures. */
export type OperationQuery<Op extends keyof Operations> = NonNullable<
  Operations[Op]["parameters"]["query"]
>;
