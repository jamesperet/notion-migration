import dotenv from 'dotenv';
import { setupCommander } from './cli/commander-setup';
import { Logger } from './cli/logger';

dotenv.config();  // Load environment variables

async function main() {
  const logger = new Logger();

  // Validate environment
  if (!process.env.NOTION_TOKEN) {
    logger.error('NOTION_TOKEN environment variable is required');
    logger.info('Create a .env file with: NOTION_TOKEN=your_token_here');
    process.exit(1);
  }

  // Setup commander and parse arguments
  const program = setupCommander();
  await program.parseAsync();
}

main().catch(error => {
  const logger = new Logger();
  logger.error(`Unexpected error: ${error.message}`);
  process.exit(1);
});