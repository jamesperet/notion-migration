import { MarkdownConverter, MarkdownConverterOptions } from '../services/markdown-converter';
import { ProgressReporter } from '../cli/progress-reporter';
import { Config } from '../types/config';
import { LinkTransformer } from '../services/link-transformer';

interface DownloadOptions {
  downloadImages?: boolean;
  downloadFiles?: boolean;
  skipExistingImages?: boolean;
  skipExistingFiles?: boolean;
}

export class ConverterFactory {
  private reporter: ProgressReporter;

  constructor(reporter: ProgressReporter) {
    this.reporter = reporter;
  }

  createConverter(config: Config, options: DownloadOptions, linkTransformer?: LinkTransformer): MarkdownConverter {
    const converter = new MarkdownConverter(config);

    if (linkTransformer) {
      converter.setLinkTransformer(linkTransformer);
    }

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

  createConverterOptions(options: DownloadOptions): MarkdownConverterOptions {
    return {
      downloadImages: options.downloadImages,
      downloadFiles: options.downloadFiles,
      skipExistingImages: options.skipExistingImages,
      skipExistingFiles: options.skipExistingFiles
    };
  }
}