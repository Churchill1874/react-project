import React from 'react';
import { Popup } from 'antd-mobile';
import avatars, { maleAvatarIds, femaleAvatarIds } from '@/common/avatar';
import './AvatarPicker.less';

interface AvatarPickerProps {
  visible: boolean;
  /** 当前选中的头像编号 */
  value?: string;
  /** 优先展示哪个分区：1 男 / 0 女，不传默认男生在前 */
  firstGender?: number;
  onSelect: (id: string) => void;
  onClose: () => void;
}

/** 头像选择弹窗：男生 / 女生分区 */
const AvatarPicker: React.FC<AvatarPickerProps> = ({ visible, value, firstGender, onSelect, onClose }) => {
  const sections = [
    { key: 'male', title: '男生头像', icon: '♂', ids: maleAvatarIds },
    { key: 'female', title: '女生头像', icon: '♀', ids: femaleAvatarIds },
  ];
  if (firstGender === 0) sections.reverse();

  return (
    <Popup
      visible={visible}
      onMaskClick={onClose}
      onClose={onClose}
      showCloseButton
      position="bottom"
      bodyClassName="avatar-picker-popup"
      bodyStyle={{ height: 'auto', maxHeight: '75vh' }}
    >
      <div className="avatar-picker">
        <div className="avatar-picker__title">选择头像</div>
        <div className="avatar-picker__body">
          {sections.map(sec => (
            <div key={sec.key} className={`avatar-picker__section avatar-picker__section--${sec.key}`}>
              <div className="avatar-picker__head">
                <span className="avatar-picker__icon">{sec.icon}</span>
                {sec.title}
                <span className="avatar-picker__count">{sec.ids.length}</span>
              </div>
              <div className="avatar-picker__grid">
                {sec.ids.map(id => (
                  <div
                    key={id}
                    className={`avatar-picker__item${value === id ? ' avatar-picker__item--active' : ''}`}
                    onClick={() => onSelect(id)}
                  >
                    <img src={avatars[id]} alt={`头像${id}`} loading="lazy" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Popup>
  );
};

export default AvatarPicker;
