/** A chat that goes on in another project is copied, so several can have it. */
export const pickFolder = (folders: string[], project = '') => {
  const own = project.replace(/[^a-z\d]/gi, '-').toLowerCase();
  return folders.find((name) => name.toLowerCase() === own) ?? folders[0];
};
