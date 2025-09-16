import { Command } from 'commander';
import { handleExtractCommand, handleWorkflowCommand } from './command-handlers';

export function setupCommander(): Command {
  const program = new Command();

  program
    .name('notion-migrate')
    .description('Extract and convert Notion pages/databases to Markdown')
    .version('1.0.0');

  program
    .command('extract')
    .description('Extract content from Notion URL')
    .argument('<url>', 'Notion page or database URL')
    .option('--download-all-pages', 'For databases: download all pages as markdown')
    .option('--skip-images', 'Skip downloading images (faster processing)')
    .option('--skip-files', 'Skip downloading files/attachments')
    .option('--skip-existing', 'Skip downloading files that already exist locally')
    .option('--config <path>', 'Use custom configuration file')
    .option('--quiet', 'Minimal output')
    .option('--verbose', 'Detailed output')
    .action(handleExtractCommand);

  program
    .command('workflow')
    .description('Process multiple workflows from configuration')
    .argument('<config>', 'Workflow configuration file path')
    .option('--parallel', 'Process workflows in parallel')
    .option('--quiet', 'Minimal output')
    .option('--verbose', 'Detailed output')
    .action(handleWorkflowCommand);

  return program;
}