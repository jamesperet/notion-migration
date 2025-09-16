import chalk from 'chalk';
import figures from 'figures';

interface OperationProgress {
  id: string;
  name: string;
  current: number;
  total?: number;
  message?: string;
  started: Date;
  completed?: Date;
  success?: boolean;
}

export class ProgressManager {
  private operations: Map<string, OperationProgress> = new Map();

  startOperation(id: string, name: string, total?: number): void {
    this.operations.set(id, {
      id,
      name,
      current: 0,
      total,
      started: new Date()
    });
  }

  updateProgress(id: string, current: number, message?: string): void {
    const operation = this.operations.get(id);
    if (operation) {
      operation.current = current;
      operation.message = message;
    }
  }

  finishOperation(id: string, success: boolean, message?: string): void {
    const operation = this.operations.get(id);
    if (operation) {
      operation.completed = new Date();
      operation.success = success;
      operation.message = message;
    }
  }

  renderCurrentProgress(): string {
    const activeOperations = Array.from(this.operations.values())
      .filter(op => !op.completed);

    if (activeOperations.length === 0) {
      return '';
    }

    const lines: string[] = [];

    for (const op of activeOperations) {
      let line = chalk.cyan(figures.arrowRight) + ' ' + op.name;

      if (op.total !== undefined) {
        const percentage = Math.round((op.current / op.total) * 100);
        const progressBar = this.createProgressBar(op.current, op.total);
        line += ` ${progressBar} ${percentage}% (${op.current}/${op.total})`;
      } else if (op.current > 0) {
        line += ` (${op.current} processed)`;
      }

      if (op.message) {
        line += '\n  ' + chalk.gray(op.message);
      }

      lines.push(line);
    }

    return lines.join('\n');
  }

  renderSummary(): string {
    const completedOperations = Array.from(this.operations.values())
      .filter(op => op.completed);

    if (completedOperations.length === 0) {
      return '';
    }

    const lines: string[] = [];
    lines.push(chalk.bold('Operation Summary:'));
    lines.push(chalk.gray('─'.repeat(50)));

    for (const op of completedOperations) {
      const status = op.success ?
        chalk.green(figures.tick) :
        chalk.red(figures.cross);

      const duration = op.completed && op.started ?
        this.formatDuration(op.completed.getTime() - op.started.getTime()) :
        'unknown';

      let line = `${status} ${op.name}`;

      if (op.total !== undefined) {
        line += ` (${op.current}/${op.total})`;
      } else if (op.current > 0) {
        line += ` (${op.current} processed)`;
      }

      line += ` - ${duration}`;

      if (op.message) {
        line += '\n  ' + chalk.gray(op.message);
      }

      lines.push(line);
    }

    return lines.join('\n');
  }

  private createProgressBar(current: number, total: number, width: number = 20): string {
    const percentage = current / total;
    const filled = Math.round(percentage * width);
    const empty = width - filled;

    return chalk.green('█'.repeat(filled)) + chalk.gray('░'.repeat(empty));
  }

  private formatDuration(ms: number): string {
    const seconds = Math.round(ms / 1000);
    if (seconds < 60) {
      return `${seconds}s`;
    }
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  }

  clear(): void {
    this.operations.clear();
  }
}