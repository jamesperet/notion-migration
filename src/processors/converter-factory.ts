import { MarkdownConverter, MarkdownConverterOptions } from '../services/markdown-converter';
import { CLIOptions } from '../cli/argument-parser';
import { ProgressReporter } from '../cli/progress-reporter';
import { Config } from '../types/config';

export class ConverterFactory {
  private reporter: ProgressReporter;

  constructor(reporter: ProgressReporter) {
    this.reporter = reporter;
  }

  createConverter(config: Config, options: CLIOptions): MarkdownConverter {
    const converter = new MarkdownConverter(config);

    if (options.downloadImages) {
      converter.setImageDownloader({
        skipExisting: options.skipExistingImages
      });
      this.reporter.reportDownloadStatus('images', true);
    } else {
      this.reporter.reportDownloadStatus('images', false);
    }

    if (options.downloadFiles) {
      converter.setFileDownloader({
        skipExisting: options.skipExistingFiles
      });
      this.reporter.reportDownloadStatus('files', true);
    } else {
      this.reporter.reportDownloadStatus('files', false);
    }

    return converter;
  }

  createConverterOptions(options: CLIOptions): MarkdownConverterOptions {
    return {
      downloadImages: options.downloadImages,
      downloadFiles: options.downloadFiles,
      skipExistingImages: options.skipExistingImages,
      skipExistingFiles: options.skipExistingFiles
    };
  }
}