import { StorageController } from './storage.controller';
import { StorageService } from './storage.service';

// Mock StorageService
function createMockStorage(): jest.Mocked<StorageService> {
  return {
    delete: jest.fn().mockResolvedValue(true),
    save: jest.fn(),
    getUrl: jest.fn(),
    exists: jest.fn(),
    saveFromUrl: jest.fn(),
    proxyUrl: jest.fn(),
    providerName: 'local',
  } as unknown as jest.Mocked<StorageService>;
}

describe('StorageController', () => {
  let controller: StorageController;
  let storage: jest.Mocked<StorageService>;

  beforeEach(() => {
    storage = createMockStorage();
    controller = new StorageController(storage);
  });

  describe('deleteFile', () => {
    it('rejects empty path', async () => {
      await expect(controller.deleteFile('')).rejects.toThrow();
    });

    it('passes through blob: URLs', async () => {
      const result = await controller.deleteFile('blob:http://localhost/some-id');
      expect(result).toEqual({ data: { deleted: true, path: 'blob:http://localhost/some-id' } });
      expect(storage.delete).not.toHaveBeenCalled();
    });

    it('strips http URL to path key', async () => {
      await controller.deleteFile('https://storage.example.com/images/photo.jpg');
      expect(storage.delete).toHaveBeenCalledWith('images/photo.jpg');
    });

    it('strips files/ prefix', async () => {
      await controller.deleteFile('files/avatars/user1/pic.png');
      expect(storage.delete).toHaveBeenCalledWith('avatars/user1/pic.png');
    });

    it('throws 404 when delete fails', async () => {
      storage.delete.mockResolvedValue(false);
      await expect(controller.deleteFile('nonexistent.jpg')).rejects.toThrow();
    });

    it('returns success on valid delete', async () => {
      const result = await controller.deleteFile('photos/test.jpg');
      expect(result).toEqual({ data: { deleted: true, path: 'photos/test.jpg' } });
    });
  });

  describe('SSRF protection (isSafeUrl)', () => {
    // Access private method for testing
    const isSafeUrl = (url: string) =>
      (controller as any).isSafeUrl(url);

    it('blocks localhost', async () => {
      expect(await isSafeUrl('http://localhost/secret')).toBe(false);
    });

    it('blocks 127.0.0.1', async () => {
      expect(await isSafeUrl('http://127.0.0.1/admin')).toBe(false);
    });

    it('blocks private IP 10.x', async () => {
      expect(await isSafeUrl('http://10.0.0.1/internal')).toBe(false);
    });

    it('blocks private IP 192.168.x', async () => {
      expect(await isSafeUrl('http://192.168.1.1/router')).toBe(false);
    });

    it('blocks private IP 172.16-31.x', async () => {
      expect(await isSafeUrl('http://172.16.0.1/internal')).toBe(false);
      expect(await isSafeUrl('http://172.31.255.255/internal')).toBe(false);
    });

    it('blocks cloud metadata IP 169.254.169.254', async () => {
      expect(await isSafeUrl('http://169.254.169.254/latest/meta-data/')).toBe(false);
    });

    it('blocks non-HTTP protocols', async () => {
      expect(await isSafeUrl('ftp://example.com/file')).toBe(false);
      expect(await isSafeUrl('file:///etc/passwd')).toBe(false);
    });

    it('blocks 0.0.0.0', async () => {
      expect(await isSafeUrl('http://0.0.0.0/')).toBe(false);
    });

    it('blocks IPv6 loopback', async () => {
      expect(await isSafeUrl('http://::1/')).toBe(false);
    });

    it('rejects invalid URLs', async () => {
      expect(await isSafeUrl('not-a-url')).toBe(false);
    });

    // Note: DNS resolution tests require network access, so we only
    // test the IP-level checks here. In production, DNS rebinding is
    // blocked by resolving and checking all IPs.
  });

  describe('downloadFile', () => {
    it('rejects empty URL', async () => {
      const mockRes = {
        setHeader: jest.fn(),
        send: jest.fn(),
        headersSent: false,
      } as any;
      await expect(controller.downloadFile('', undefined, mockRes)).rejects.toThrow();
    });

    it('rejects localhost URLs (SSRF)', async () => {
      const mockRes = {
        setHeader: jest.fn(),
        send: jest.fn(),
        headersSent: false,
      } as any;
      await expect(
        controller.downloadFile('http://localhost/admin', undefined, mockRes),
      ).rejects.toThrow();
    });
  });
});
