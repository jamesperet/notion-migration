import { MarkdownConverter, MarkdownConverterOptions } from '../services/markdown-converter';
import { CLIOptions } from '../cli/argument-parser';
import { ProgressReporter } from '../cli/progress-reporter';

export class ConverterFactory {
  private reporter: ProgressReporter;

  constructor(reporter: ProgressReporter) {
    this.reporter = reporter;
  }

  createConverter(outputDir: string, options: CLIOptions): MarkdownConverter {
    const converter = new MarkdownConverter();

    if (options.downloadImages) {
      converter.setImageDownloader(outputDir, {
        skipExisting: options.skipExistingImages
      });
      this.reporter.reportDownloadStatus('images', true);
    } else {
      this.reporter.reportDownloadStatus('images', false);
    }

    if (options.downloadFiles) {
      converter.setFileDownloader(outputDir, options.skipExistingFiles);
      this.reporter.reportDownloadStatus('files', true);
    } else {
      this.reporter.reportDownloadStatus('files', false);
    }

    return converter;
  }

  createConverterOptions(outputDir: string, options: CLIOptions): MarkdownConverterOptions {
    return {
      downloadImages: options.downloadImages,
      downloadFiles: options.downloadFiles,
      outputDir: outputDir,
      skipExistingImages: options.skipExistingImages,
      skipExistingFiles: options.skipExistingFiles
    };
  }
}