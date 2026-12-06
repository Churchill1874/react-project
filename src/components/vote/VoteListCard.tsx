import { Link } from 'react-router-dom';
import { Ellipsis, Image } from 'antd-mobile';
import { FcReading } from 'react-icons/fc';
import { MessageOutline } from 'antd-mobile-icons';
import { VoteType, votePercent, remainText } from '@/components/vote/api';
import { getImgUrl } from '@/utils/commentUtils';
import '@/components/vote/Vote.less';

type Props = {
  vote: VoteType;
  maxOptions?: number; // 卡片上最多展示几个选项
  onClick?: () => void;
};

// 投票列表卡片：封面 + 标题 + 前几个选项的票数条
const VoteListCard: React.FC<Props> = ({ vote, maxOptions = 3, onClick }) => {
  const shown = vote.options.slice(0, maxOptions);
  const restCount = vote.options.length - shown.length;
  // 只要有一个选项带图，所有选项都留出图片位置，保证文字对齐
  const hasOptionImage = shown.some((o) => !!o.imagePath);
  // 票数最高的选项高亮
  const maxCount = Math.max(0, ...vote.options.map((o) => o.voteCount || 0));

  return (
    <Link to={`/vote/${vote.id}`} className={`vote-list-card ${vote.ended ? 'ended' : ''}`} onClick={onClick}>
      <div className="vote-list-head">
        {vote.coverImagePath && (
          <div className="vote-list-cover">
            <Image src={getImgUrl(vote.coverImagePath)} alt={vote.title} fit="cover" width="100%" height="100%" />
          </div>
        )}
        <div className="vote-list-main">
          <div className="vote-list-title">
            <Ellipsis direction="end" rows={2} content={vote.title} />
          </div>
          <div className="vote-list-meta">
            <span className={`vote-status-tag ${vote.ended ? 'ended' : 'going'}`}>{vote.ended ? '已截止' : '进行中'}</span>
            {vote.isTop && <span className="vote-pill top">置顶</span>}
            <span className="vote-pill">{vote.voterCount} 人参与</span>
            {!vote.ended && <span className="vote-pill remain">{remainText(vote.deadline)}</span>}
          </div>
        </div>
      </div>

      <div className="vote-list-options">
        {shown.map((o) => {
          const percent = votePercent(o.voteCount, vote.voterCount);
          const isLeading = maxCount > 0 && o.voteCount === maxCount;
          return (
            <div className={`vote-mini-option ${hasOptionImage ? 'with-image' : ''} ${isLeading ? 'leading' : ''}`} key={o.id}>
              <div className="vote-mini-bar" style={{ width: `${Math.min(percent, 100)}%` }} />
              <div className="vote-mini-text">
                <span className="vote-mini-label">
                  {hasOptionImage &&
                    (o.imagePath ? (
                      <img className="vote-mini-thumb" src={getImgUrl(o.imagePath)} alt={o.content} loading="lazy" />
                    ) : (
                      <span className="vote-mini-thumb vote-mini-thumb-empty" />
                    ))}
                  <span className="vote-mini-name">{o.content}</span>
                </span>
                <span className="vote-mini-percent">
                  <span className="vote-mini-count">{o.voteCount || 0}票</span>
                  {percent}%
                </span>
              </div>
            </div>
          );
        })}
        {restCount > 0 && <div className="vote-list-rest">另有 {restCount} 个选项未显示</div>}
      </div>

      {/* 底部：浏览 / 评论 + 去投票 */}
      <div className="vote-list-footer">
        <div className="vote-list-counts">
          <span className="vote-list-count">
            <FcReading fontSize={15} />
            {vote.viewCount || 0}
          </span>
          <span className="vote-list-count">
            <MessageOutline fontSize={15} />
            {vote.commentsCount || 0}
          </span>
        </div>
        <span className={`vote-list-action ${vote.ended ? 'ended' : ''}`}>{vote.ended ? '查看结果' : '去投票'}</span>
      </div>
    </Link>
  );
};

export default VoteListCard;
