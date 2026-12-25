export const readTicketNumber = (typed: string): number | undefined => {
  const found = /^[1-9]\d{0,8}$/.exec(typed.trim());
  return found ? Number(found[0]) : undefined;
};
