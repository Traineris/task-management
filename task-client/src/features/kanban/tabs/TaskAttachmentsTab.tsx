import React from 'react';
import { Upload, Eye, FileText, ExternalLink, Download, Trash2 } from 'lucide-react';
import type { Attachment } from '../../../types';

interface TaskAttachmentsTabProps {
  attachments: Attachment[];
  isUploading: boolean;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDeleteAttachment: (attachmentId: string) => void;
  onPreviewImage: (preview: { url: string; filename: string }) => void;
  getFileUrl: (url: string) => string;
}

export const TaskAttachmentsTab: React.FC<TaskAttachmentsTabProps> = ({
  attachments,
  isUploading,
  onFileUpload,
  onDeleteAttachment,
  onPreviewImage,
  getFileUrl,
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          padding: '14px',
          border: '2px dashed var(--border-default)',
          borderRadius: 'var(--radius-sm)',
          backgroundColor: '#FAFBFC',
          cursor: isUploading ? 'not-allowed' : 'pointer',
          fontSize: '13px',
          fontWeight: 600,
          color: 'var(--color-primary)',
        }}
      >
        <Upload size={16} />
        <span>{isUploading ? 'Sedang Mengunggah...' : 'Pilih File untuk Diunggah (Maks 5MB)'}</span>
        <input
          type="file"
          style={{ display: 'none' }}
          onChange={onFileUpload}
          disabled={isUploading}
        />
      </label>

      {attachments.length === 0 ? (
        <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '12px 0' }}>
          Belum ada lampiran file.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px' }}>
          {attachments.map((att) => {
            const isImg = att.fileType.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(att.filename);
            const fileUrl = getFileUrl(att.url);

            return (
              <div
                key={att._id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  overflow: 'hidden',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                {isImg ? (
                  <button
                    type="button"
                    onClick={() => onPreviewImage({ url: fileUrl, filename: att.filename })}
                    style={{
                      height: '110px',
                      width: '100%',
                      padding: 0,
                      border: 'none',
                      backgroundColor: '#F1F5F9',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                      overflow: 'hidden',
                    }}
                    title="Klik untuk membuka pratinjau gambar penuh"
                  >
                    <img
                      src={fileUrl}
                      alt={att.filename}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        backgroundColor: 'rgba(0,0,0,0.2)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: 0,
                        transition: 'opacity 0.2s',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                      onMouseLeave={(e) => (e.currentTarget.style.opacity = '0')}
                    >
                      <span style={{ backgroundColor: 'rgba(0,0,0,0.7)', color: '#FFFFFF', padding: '4px 8px', borderRadius: '4px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Eye size={12} /> Pratinjau
                      </span>
                    </div>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => window.open(fileUrl, '_blank', 'noopener,noreferrer')}
                    style={{
                      height: '80px',
                      width: '100%',
                      padding: 0,
                      border: 'none',
                      backgroundColor: '#F8FAFC',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                    }}
                    title="Klik untuk membuka file di tab baru"
                  >
                    <FileText size={28} color="var(--color-primary)" />
                    <span style={{ fontSize: '10px', color: 'var(--color-primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '2px' }}>
                      Buka di Tab Baru <ExternalLink size={10} />
                    </span>
                  </button>
                )}

                <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 600,
                      color: 'var(--text-heading)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    title={att.filename}
                  >
                    {att.filename}
                  </span>
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    {(att.fileSize / 1024).toFixed(1)} KB • {att.uploadedBy?.name || 'User'}
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px', paddingTop: '4px', borderTop: '1px solid var(--border-subtle)' }}>
                    <a
                      href={fileUrl}
                      download={att.filename}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        fontSize: '11px',
                        color: 'var(--color-primary)',
                        textDecoration: 'none',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <Download size={12} /> Unduh
                    </a>
                    <button
                      type="button"
                      onClick={() => onDeleteAttachment(att._id)}
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--color-danger)' }}
                      title="Hapus file"
                      aria-label={`Hapus ${att.filename}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
