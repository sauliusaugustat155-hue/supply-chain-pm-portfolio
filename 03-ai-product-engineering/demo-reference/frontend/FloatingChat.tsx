import React, { useState, useRef, useEffect } from 'react';
import {
  FloatButton,
  Card,
  Input,
  Button,
  List,
  Space,
  Typography,
  Tag,
  Divider,
  Spin,
  Avatar,
  Table,
  message
} from 'antd';
import {
  MessageOutlined,
  CloseOutlined,
  SendOutlined,
  RobotOutlined,
  UserOutlined,
  DownloadOutlined
} from '@ant-design/icons';
import { Line } from '@ant-design/charts';

const { Text } = Typography;

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  content: string;
  renderType?: 'text' | 'chart' | 'kpi' | 'loading' | 'table';
  payload?: any;
}

/**
 * 全局悬浮 AI 运营助理对话组件（800px × 520px 宽幅面板）
 * 支持双通道输出：自然语言总结 + 结构化组件渲染（KPI 卡 / 折线图 / 可导出 CSV 表格）
 */
const FloatingChat: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'intro_1',
      role: 'ai',
      content: '您好！我是您的供应链智能运营助理。',
      renderType: 'text'
    },
    {
      id: 'intro_2',
      role: 'ai',
      content: '您可以直接提问，例如：“昨天销售额是多少？”或“查询严重缺货机器”。',
      renderType: 'text'
    }
  ]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (open) {
      setTimeout(scrollToBottom, 100);
    }
  }, [messages, open]);

  const handleSend = () => {
    if (!inputValue.trim()) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue
    };

    const loadingMsg: ChatMessage = {
      id: (Date.now() + 1).toString(),
      role: 'ai',
      content: '正在为您查询数据，请稍候...',
      renderType: 'loading'
    };

    setMessages((prev) => [...prev, userMsg, loadingMsg]);
    setInputValue('');

    fetch('http://localhost:3001/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: userMsg.content })
    })
      .then((res) => res.json())
      .then((data) => {
        setMessages((prev) => {
          const newMsgs = prev.filter((m) => m.renderType !== 'loading');
          return [
            ...newMsgs,
            {
              id: Date.now().toString(),
              role: data.role || 'ai',
              content: data.content || '未取回数据',
              renderType: data.renderType || 'text',
              payload: data.payload
            }
          ];
        });
      })
      .catch(() => {
        setMessages((prev) => {
          const newMsgs = prev.filter((m) => m.renderType !== 'loading');
          return [
            ...newMsgs,
            {
              id: Date.now().toString(),
              role: 'ai',
              content: '服务查询失败，请检查本地 Mock 后端（port 3001）是否已启动。',
              renderType: 'text'
            }
          ];
        });
      });
  };

  const renderMessageContent = (msg: ChatMessage) => {
    if (msg.renderType === 'loading') {
      return (
        <div>
          <Spin size="small" />
          <Text type="secondary" style={{ marginLeft: 8 }}>
            {msg.content}
          </Text>
        </div>
      );
    }

    if (msg.renderType === 'kpi' && msg.payload) {
      return (
        <div>
          <Text>{msg.content}</Text>
          <Card size="small" style={{ marginTop: 10, background: '#f5f5f5', borderRadius: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text type="secondary">营收额</Text>
              <Text strong style={{ fontSize: 16 }}>
                ¥ {msg.payload.total_revenue}
              </Text>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text type="secondary">综合毛利率</Text>
              <Text strong>{msg.payload.gross_margin}</Text>
            </div>
            <Divider style={{ margin: '8px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <Text type="secondary">环比昨日</Text>
              <Text type={msg.payload.trend === 'up' ? 'success' : 'danger'}>
                {msg.payload.compare}
              </Text>
            </div>
          </Card>
        </div>
      );
    }

    if (msg.renderType === 'chart' && msg.payload) {
      const config = {
        data: msg.payload,
        xField: 'date',
        yField: 'sales',
        height: 180,
        smooth: true,
        color: '#1677ff',
        point: { size: 4, shape: 'circle' }
      };
      return (
        <div>
          <Text>{msg.content}</Text>
          <div style={{ marginTop: 10, padding: 8, background: '#fff', borderRadius: 8, border: '1px solid #f0f0f0' }}>
            <Line {...config} />
          </div>
        </div>
      );
    }

    if (msg.renderType === 'table' && msg.payload) {
      const columns = [
        { title: '商品名称', dataIndex: 'name', key: 'name' },
        { title: '点位', dataIndex: 'location', key: 'location' },
        { title: '销量', dataIndex: 'sales', key: 'sales', sorter: (a: any, b: any) => a.sales - b.sales },
        { title: '销售额(元)', dataIndex: 'revenue', key: 'revenue' },
        { title: '毛利率', dataIndex: 'margin', key: 'margin' }
      ];

      const handleExport = () => {
        const headers = columns.map((c) => c.title).join(',');
        const rows = msg.payload
          .map((row: any) => `${row.name},${row.location},${row.sales},${row.revenue},${row.margin}`)
          .join('\n');
        const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + headers + '\n' + rows;
        const link = document.createElement('a');
        link.setAttribute('href', encodeURI(csvContent));
        link.setAttribute('download', '商品销售明细数据.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        message.success('数据已导出为 CSV');
      };

      return (
        <div style={{ width: '100%', minWidth: 450 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text>{msg.content}</Text>
            <Button type="primary" size="small" icon={<DownloadOutlined />} onClick={handleExport}>
              导出数据
            </Button>
          </div>
          <div style={{ marginTop: 10, background: '#fff', borderRadius: 8, border: '1px solid #f0f0f0', overflow: 'hidden' }}>
            <Table dataSource={msg.payload} columns={columns} size="small" pagination={false} />
          </div>
        </div>
      );
    }

    return <Text style={{ whiteSpace: 'pre-line' }}>{msg.content}</Text>;
  };

  return (
    <>
      <FloatButton
        icon={<MessageOutlined />}
        type="primary"
        style={{ right: 32, bottom: 64, width: 56, height: 56 }}
        badge={{ dot: true }}
        onClick={() => setOpen(!open)}
        tooltip="AI 运营助理"
      />

      {open && (
        <Card
          title={
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Space>
                <RobotOutlined style={{ color: '#1677ff' }} />
                <span>智能数据分析助理</span>
                <Tag color="blue" bordered={false} style={{ marginLeft: 8 }}>
                  Beta
                </Tag>
              </Space>
              <Button type="text" icon={<CloseOutlined />} onClick={() => setOpen(false)} size="small" />
            </div>
          }
          style={{
            position: 'fixed',
            right: 40,
            bottom: 130,
            width: 800,
            height: 520,
            boxShadow: '0 12px 48px 16px rgba(0, 0, 0, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            zIndex: 9999,
            borderRadius: 12,
            overflow: 'hidden'
          }}
          styles={{
            body: {
              padding: 0,
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }
          }}
        >
          <div style={{ flex: 1, overflowY: 'auto', padding: '16px', backgroundColor: '#f9f9f9' }}>
            <List
              split={false}
              dataSource={messages}
              renderItem={(msg) => (
                <List.Item style={{ justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start', padding: '8px 0' }}>
                  {msg.role === 'ai' && (
                    <Avatar
                      icon={<RobotOutlined />}
                      style={{ backgroundColor: '#1677ff', marginRight: 8, flexShrink: 0 }}
                      size="small"
                    />
                  )}
                  <div
                    style={{
                      maxWidth: msg.renderType === 'table' ? '90%' : '75%',
                      backgroundColor: msg.role === 'user' ? '#1677ff' : '#ffffff',
                      color: msg.role === 'user' ? '#ffffff' : '#333333',
                      padding: '8px 12px',
                      borderRadius: msg.role === 'user' ? '12px 2px 12px 12px' : '2px 12px 12px 12px',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                      wordBreak: 'break-word'
                    }}
                  >
                    {renderMessageContent(msg)}
                  </div>
                  {msg.role === 'user' && (
                    <Avatar
                      icon={<UserOutlined />}
                      style={{ backgroundColor: '#87d068', marginLeft: 8, flexShrink: 0 }}
                      size="small"
                    />
                  )}
                </List.Item>
              )}
            />
            <div ref={messagesEndRef} />
          </div>

          <div style={{ padding: '12px 16px', borderTop: '1px solid #f0f0f0', backgroundColor: '#fff' }}>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8, overflowX: 'auto', paddingBottom: 4 }}>
              <Tag style={{ cursor: 'pointer' }} onClick={() => setInputValue('昨天的总销售额与毛利')}>
                📊 商品销售
              </Tag>
              <Tag style={{ cursor: 'pointer' }} onClick={() => setInputValue('打出上周的销售趋势图')}>
                📈 销售趋势
              </Tag>
              <Tag style={{ cursor: 'pointer' }} onClick={() => setInputValue('查询严重缺货机器')}>
                🚨 缺货预警
              </Tag>
              <Tag style={{ cursor: 'pointer' }} onClick={() => setInputValue('打出上月结算对账单')}>
                💰 财务对账
              </Tag>
            </div>
            <Space.Compact style={{ width: '100%' }}>
              <Input
                placeholder="试着问问销售、缺货或对账情况..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onPressEnter={handleSend}
              />
              <Button type="primary" icon={<SendOutlined />} onClick={handleSend} />
            </Space.Compact>
          </div>
        </Card>
      )}
    </>
  );
};

export default FloatingChat;
