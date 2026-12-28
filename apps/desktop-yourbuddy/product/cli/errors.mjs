/** Expected failures while resolving and invoking a YourBuddy CLI operation. */
import { HarnessError } from '@deepseek-ai/dsh-error'

/** Keep the CLI failure name stable across Desktop builds. */
export class YourBuddyCliError extends HarnessError {
  name = 'YourBuddyCliError'
}
