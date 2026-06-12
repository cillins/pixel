import { Logger } from '@nestjs/common';
// ali-oss default export: lazy-imported to avoid loading when STORAGE_TYPE=local.
type OSS = typeof import('ali-oss').default;
let _ossModule: OSS | null = null;

function getOSS(): OSS {
  if (_ossModule) return _ossModule;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  _ossModule = require('ali-oss').default as OSS;
  return _ossModule;
}

import { ProviderError } from '../../common/http/axios-client.factory';

const logger = new Logger('OSSClient');

/**
 * Lazy singleton for the Alibaba OSS bucket. Mirrors Python's
 * `oss_utils.OSSClient.get_bucket()` — if creds are missing we log once
 * and return null, so dev with `STORAGE_TYPE=local` doesn't need any
 * Alibaba env vars set.
 */
class OssClient {
  private static _bucket: import('ali-oss').default | null = null;
  private static _warned = false;

  static getBucket(): import('ali-oss').default | null {
    if (OssClient._bucket) return OssClient._bucket;
    if (OssClient._warned) return null;

    const accessKeyId = process.env.ALIBABA_CLOUD_ACCESS_KEY_ID;
    const accessKeySecret = process.env.ALIBABA_CLOUD_ACCESS_KEY_SECRET;
    const bucketName = process.env.OSS_BUCKET;
    const region = process.env.OSS_REGION;
    const endpoint = process.env.OSS_ENDPOINT;

    if (!accessKeyId || !accessKeySecret || !bucketName) {
      logger.warn(
        'OSS credentials not configured (ALIBABA_CLOUD_ACCESS_KEY_ID / _SECRET / OSS_BUCKET). ' +
          'Set them or use STORAGE_TYPE=local for development.',
      );
      OssClient._warned = true;
      return null;
    }

    try {
      const OSS = getOSS();
      OssClient._bucket = new OSS({
        accessKeyId,
        accessKeySecret,
        bucket: bucketName,
        // `endpoint` wins over `region`; both are valid forms.
        ...(endpoint ? { endpoint } : { region }),
      });
      logger.log(`OSS bucket initialized: ${bucketName}`);
      return OssClient._bucket;
    } catch (err) {
      logger.error(`Failed to init OSS bucket: ${(err as Error).message}`);
      OssClient._warned = true;
      return null;
    }
  }

  static requireBucket(): import('ali-oss').default {
    const b = OssClient.getBucket();
    if (!b) {
      throw new ProviderError(
        'OSS is not configured. Set STORAGE_TYPE=local or provide OSS_* + ALIYUN_* env vars.',
        'oss',
        'NOT_CONFIGURED',
        false,
      );
    }
    return b;
  }
}

export const OSSClient = OssClient;
