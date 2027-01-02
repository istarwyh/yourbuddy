/** Copy the generated skill tree to a Desktop resources directory or an isolated replay workspace.
 * @param resources Parent directory of the packaged CLI.
 * @param files Optional generated skill files, relative to the skill root.
 */
export function installSkill(resources: string, files?: ReadonlyMap<string, string>): void
