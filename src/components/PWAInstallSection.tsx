import {Download, Share, Smartphone} from 'lucide-react';
import React, {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallSection: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4F0] text-[#0F5C4D]">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-semibold text-neutral-900">Đã cài đặt trên thiết bị</p>
            <p className="text-sm text-neutral-600">
              Ứng dụng đang chạy ở chế độ độc lập và hỗ trợ ngoại tuyến.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4F0] text-[#0F5C4D]">
          <Smartphone className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-neutral-900">Cài đặt lên Màn hình chính</h3>
          <p className="mt-1 text-sm text-neutral-600">
            Cài ứng dụng vào iPhone để mở nhanh như ứng dụng riêng và sử dụng không cần mạng.
          </p>
        </div>
      </div>

      <div className="mt-4">
        {isInstallable ? (
          <button
            type="button"
            onClick={install}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-3 text-base font-semibold text-white transition active:scale-[0.99]"
          >
            <Download className="h-5 w-5" />
            <span>Cài đặt ứng dụng</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowIOSGuide((v) => !v)}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-neutral-50 px-4 py-3 text-base font-semibold text-neutral-900 transition hover:bg-neutral-100 active:scale-[0.99]"
          >
            <Share className="h-5 w-5 text-[#0F5C4D]" />
            <span>{isIOS ? 'Hướng dẫn cài trên iPhone' : 'Hướng dẫn cài PWA'}</span>
          </button>
        )}
      </div>

      {showIOSGuide && (
        <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-sm leading-relaxed text-neutral-700">
          <p className="font-semibold text-neutral-900">Cách cài đặt trên Safari (iPhone):</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5">
            <li>Mở trang này bằng trình duyệt <strong>Safari</strong>.</li>
            <li>Nhấn nút <strong>Chia sẻ</strong> (biểu tượng ô vuông có mũi tên hướng lên ở thanh dưới).</li>
            <li>Cuộn xuống và chọn <strong>Thêm vào MH chính</strong> (Add to Home Screen).</li>
            <li>Nhấn <strong>Thêm</strong> ở góc trên bên phải để hoàn tất.</li>
          </ol>
        </div>
      )}
    </div>
  );
};
