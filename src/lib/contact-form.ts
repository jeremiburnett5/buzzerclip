// Shared by the contact form and the route that saves it.
export const CONTACT_WHO = [["parent", "Parent"], ["coach", "Coach"], ["athlete", "Athlete"]] as const;
export const isContactWho = (v: unknown): v is (typeof CONTACT_WHO)[number][0] => CONTACT_WHO.some(([id]) => id === v);
