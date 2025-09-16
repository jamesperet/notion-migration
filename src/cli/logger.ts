import chalk from 'chalk';
import figures from 'figures';
import ora, { Ora } from 'ora';
import logUpdate from 'log-update';
import cliCursor from 'cli-cursor';

export class Logger {
  private spinners: Map<string, Ora> = new Map();
  private dynamicMode = false;

  success(message: string): void {
    console.log(chalk.green(figures.tick) + ' ' + message);
  }

  error(message: string): void {
    console.log(chalk.red(figures.cross) + ' ' + message);
  }

  warning(message: string): void {
    console.log(chalk.yellow(figures.warning) + ' ' + message);
  }

  info(message: string): void {
    console.log(chalk.blue(figures.info) + ' ' + message);
  }

  createSpinner(id: string, text: string): void {
    if (this.spinners.has(id)) {
      this.spinners.get(id)?.stop();
    }

    const spinner = ora({
      text,
      color: 'cyan'
    }).start();

    this.spinners.set(id, spinner);
  }

  updateSpinner(id: string, text: string): void {
    const spinner = this.spinners.get(id);
    if (spinner) {
      spinner.text = text;
    }
  }

  succeedSpinner(id: string, text?: string): void {
    const spinner = this.spinners.get(id);
    if (spinner) {
      spinner.succeed(text);
      this.spinners.delete(id);
    }
  }

  failSpinner(id: string, text?: string): void {
    const spinner = this.spinners.get(id);
    if (spinner) {
      spinner.fail(text);
      this.spinners.delete(id);
    }
  }

  startDynamicUpdate(): void {
    this.dynamicMode = true;
    cliCursor.hide();
  }

  updateDynamic(content: string): void {
    if (this.dynamicMode) {
      logUpdate(content);
    }
  }

  finalizeDynamic(): void {
    if (this.dynamicMode) {
      logUpdate.done();
      cliCursor.show();
      this.dynamicMode = false;
    }
  }

  stopAllSpinners(): void {
    this.spinners.forEach(spinner => spinner.stop());
    this.spinners.clear();
  }
}