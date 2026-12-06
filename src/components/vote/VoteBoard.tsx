import { useEffect, useMemo, useState } from 'react';
import { Button, Dialog, Image, ImageViewer, Toast } from 'antd-mobile';
import { CheckCircleFill } from 'antd-mobile-icons';
import { useNavigate } from 'react-router-dom';
import { VoteType, VoteSubmit_Request, votePercent } from '@/components/vote/api';
import { getImgUrl } from '@/utils/commentUtils';
import useStore from '@/zustand/store';
import '@/components/vote/Vote.less';

type Props = {
  vote: VoteType;
  onVoted: (vote: VoteType) => void; // 投票成功后返回最新数据
};

// 投票选项 + 结果条 + 投票按钮
const VoteBoard: React.FC<Props> = ({ vote, onVoted }) => {
  const navigate = useNavigate();
  const tokenId = useStore((s) => s.tokenId);

  const myIds = useMemo(() => (vote.myOptionIds || []).map(String), [vote.myOptionIds]);
  const [selected, setSelected] = useState<string[]>(myIds);
  const [submitting, setSubmitting] = useState(false);
  const [previewImage, setPreviewImage] = useState<string>();

  useEffect(() => {
    setSelected(myIds);
  }, [myIds]);

  // 每人只能投一次，投过之后不能再改
  const hasVoted = myIds.length > 0;
  const locked = vote.ended || hasVoted;

  // 当前领先的票数，用来高亮第一名
  const maxCount = Math.max(0, ...vote.options.map((o) => o.voteCount || 0));

  const toggle = (optionId: string) => {
    if (locked) return;
    if (vote.multiSelect) {
      setSelected((prev) => (prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId]));
    } else {
      setSelected([optionId]);
    }
  };

  const submit = async () => {
    if (!tokenId) {
      Toast.show({ content: '登录后才能投票' });
      navigate('/login');
      return;
    }
    if (selected.length === 0) {
      Toast.show({ content: '请先选择选项' });
      return;
    }
    const names = vote.options
      .filter((o) => selected.includes(String(o.id)))
      .map((o) => `「${o.content}」`)
      .join('、');
    const confirmed = await Dialog.confirm({
      title: '确认投票',
      content: `确认投给 ${names}？投出后不能修改。`,
      confirmText: '确认投票',
      cancelText: '再想想',
    });
    if (!confirmed) return;

    setSubmitting(true);
    try {
      const resp = await VoteSubmit_Request({ voteId: vote.id, optionIds: selected });
      if (resp.code === 0 && resp.data) {
        Toast.show({ icon: 'success', content: '投票成功' });
        onVoted(resp.data);
      }
    } finally {
      setSubmitting(false);
    }
  };

  let buttonText = '投 票';
  if (hasVoted) buttonText = '你已投票';
  else if (vote.ended) buttonText = '投票已截止';

  return (
    <div className="vote-board">
      <div className="vote-board-tip">
        <span className="vote-board-type">{vote.multiSelect ? '多选' : '单选'}</span>
        {!vote.ended && <span>{hasVoted ? '你已投票，结果如下' : '每人只能投一次，投出后不能修改'}</span>}
        {vote.ended && <span>投票已截止，以下为最终结果</span>}
      </div>

      {vote.options.map((option) => {
        const id = String(option.id);
        const isSelected = selected.includes(id);
        const isMine = myIds.includes(id);
        const percent = votePercent(option.voteCount, vote.voterCount);
        const isLeading = maxCount > 0 && option.voteCount === maxCount;

        return (
          <div
            key={id}
            className={`vote-option ${isSelected ? 'selected' : ''} ${locked ? 'disabled' : ''}`}
            onClick={() => toggle(id)}
          >
            {/* 结果进度条（底层） */}
            <div className={`vote-option-bar ${isLeading ? 'leading' : ''}`} style={{ width: `${Math.min(percent, 100)}%` }} />

            <div className="vote-option-inner">
              {option.imagePath && (
                <div
                  className="vote-option-image"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewImage(getImgUrl(option.imagePath));
                  }}
                >
                  <Image src={getImgUrl(option.imagePath)} alt={option.content} fit="cover" width={52} height={52} />
                </div>
              )}

              <div className="vote-option-text">
                <div className="vote-option-content">
                  {option.content}
                  {isLeading && <span className="vote-option-leading">领先</span>}
                  {isMine && <span className="vote-option-mine">我的选择</span>}
                </div>
                <div className="vote-option-stat">{option.voteCount || 0} 票</div>
              </div>

              <div className={`vote-option-percent ${isLeading ? 'leading' : ''}`}>{percent}%</div>

              <div className={`vote-option-check ${vote.multiSelect ? 'square' : ''} ${isSelected ? 'checked' : ''}`}>
                {isSelected && <CheckCircleFill fontSize={22} color="#1677ff" />}
              </div>
            </div>
          </div>
        );
      })}

      <Button
        block
        color="primary"
        shape="rounded"
        className="vote-submit"
        loading={submitting}
        disabled={locked || selected.length === 0}
        onClick={submit}
      >
        {buttonText}
      </Button>

      <ImageViewer image={previewImage} visible={!!previewImage} onClose={() => setPreviewImage(undefined)} />
    </div>
  );
};

export default VoteBoard;
