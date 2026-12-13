/**
 * The offer clicked on the home page ("/signup?plan=yearly") is kept in this
 * cookie during the email-link login, so the onboarding can pre-select it.
 * It only pre-selects: the owner confirms the offer in the onboarding.
 */
export const PLAN_COOKIE = "yamouri_plan";
