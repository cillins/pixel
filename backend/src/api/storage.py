import ipaddress
import logging
import socket
from typing import Optional
from urllib.parse import urlparse

import httpx
from fastapi import APIRouter, Query, Response
from fastapi.responses import StreamingResponse

from src.models.schemas import ResponseModel
from src.services.storage_service import storage_manager
from src.utils.errors import InvalidParameterException, StorageException

router = APIRouter(prefix="/storage", tags=["Storage"])
logger = logging.getLogger(__name__)


def _check_ip_safety(ip_str: str) -> bool:
    """Check if a resolved IP address is safe (not private/loopback/reserved)."""
    try:
        ip = ipaddress.ip_address(ip_str)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            return False
        return True
    except ValueError:
        return False


def _is_safe_url(url: str) -> bool:
    """Check if URL is safe to fetch (blocks SSRF: localhost, private IPs, cloud metadata).

    Resolves DNS before validation to prevent DNS rebinding attacks.
    """
    try:
        parsed = urlparse(url)
        if parsed.scheme not in ("http", "https"):
            return False
        hostname = parsed.hostname
        if not hostname:
            return False
        # Block localhost variants
        if hostname in ("localhost", "127.0.0.1", "::1", "0.0.0.0"):
            return False
        # Block cloud metadata endpoints
        if hostname == "169.254.169.254":
            return False
        # Check if hostname is a raw IP address
        try:
            ip = ipaddress.ip_address(hostname)
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                return False
            return True
        except ValueError:
            pass
        # Domain name: resolve DNS and validate all resolved IPs
        try:
            addrinfos = socket.getaddrinfo(
                hostname, parsed.port or 443, family=socket.AF_UNSPEC, type=socket.SOCK_STREAM
            )
            for _, _, _, _, sockaddr in addrinfos:
                resolved_ip = sockaddr[0]
                if not _check_ip_safety(resolved_ip):
                    return False
            return True
        except (socket.gaierror, OSError):
            return False
    except Exception as e:
        logger.warning(f"URL safety check failed for '{url}': {e}")
        return False


@router.delete("/files", response_model=ResponseModel)
async def delete_file(path: str = Query(..., description="File path or URL to delete")):
    """删除 a file from storage.

    Raises:
        InvalidParameterException: Path is invalid
        StorageException: Failed to delete file
    """
    # 参数 validation
    if not path or not path.strip():
        raise InvalidParameterException("path", "File path cannot be empty")

    # Blob URLs are client-side only, nothing to delete on server
    if path.startswith("blob:"):
        return ResponseModel(data={"deleted": True, "path": path})

    try:
        # 提取 key from URL if needed
        key = path
        if path.startswith(("http://", "https://")):
            from urllib.parse import urlparse

            parsed = urlparse(path)
            key = parsed.path.lstrip("/")

        # Handle local storage prefix /files/
        if key.startswith("files/"):
            key = key[6:]

        success = storage_manager.delete(key)
        if success:
            return ResponseModel(data={"deleted": True, "path": key})
        else:
            # File doesn't exist or deletion failed
            raise StorageException("delete", "File not found or deletion failed")

    except StorageException:
        raise
    except Exception as e:
        logger.error(f"Failed to delete file {path}: {e}", exc_info=True)
        raise StorageException("delete", str(e))


@router.get("/download")
async def download_file(
    url: str = Query(..., description="Original or signed media URL"),
    filename: Optional[str] = Query(None, description="Optional download filename"),
):
    """
    专用下载接口：
    - 后端代理拉取远端资源
    - 设置 Content-Disposition=attachment，避免浏览器直接在当前页打开视频/音频
    """
    if not url or not url.strip():
        raise InvalidParameterException("url", "Download url cannot be empty")

    # SSRF protection: validate URL before fetching
    if not _is_safe_url(url):
        raise InvalidParameterException("url", "URL not allowed (blocks localhost/private IPs)")

    # 如果是 OSS 原始地址，可以在这里重新签名（视业务需要）
    try:
        signed_url = storage_manager.sign_url(url) or url
    except Exception as e:
        logger.warning(f"Failed to sign URL '{url}', using original: {e}")
        # 签名失败时退回原始 URL
        signed_url = url

    try:
        client_timeout = httpx.Timeout(60.0)
        async with httpx.AsyncClient(timeout=client_timeout, follow_redirects=True) as client:
            upstream = await client.get(signed_url)
            upstream.raise_for_status()

            # 透传部分头部（例如 Content-Type）
            content_type = upstream.headers.get("content-type", "application/octet-stream")
            content_length = upstream.headers.get("content-length")

            # 下载文件名：优先使用 query 参数，其次从 URL / 头部推断
            final_name = filename
            if not final_name:
                # 从 URL path 中取最后一段
                from urllib.parse import urlparse

                parsed = urlparse(url)
                candidate = (parsed.path or "").rstrip("/").split("/")[-1] or "download"
                final_name = candidate

            headers = {
                "Content-Disposition": f'attachment; filename="{final_name}"',
                "Content-Type": content_type,
            }
            if content_length is not None:
                headers["Content-Length"] = content_length

            return StreamingResponse(
                iter(upstream.iter_bytes()),
                status_code=upstream.status_code,
                headers=headers,
                media_type=content_type,
            )
    except Exception as e:
        logger.error(f"Failed to proxy download for {url}: {e}", exc_info=True)
        # 返回一个统一错误响应，而不是让浏览器打开原地址
        return Response(
            content="Failed to download file",
            status_code=500,
            media_type="text/plain; charset=utf-8",
        )
