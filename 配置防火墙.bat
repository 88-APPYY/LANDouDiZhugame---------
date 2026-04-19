@echo off
echo ========================================
echo 斗地主游戏 - 防火墙配置工具
echo ========================================
echo.
echo 正在添加防火墙规则，允许端口3000...
echo.

REM 添加入站规则
netsh advfirewall firewall add rule name="斗地主游戏服务器-TCP" dir=in action=allow protocol=TCP localport=3000
netsh advfirewall firewall add rule name="斗地主游戏服务器-UDP" dir=in action=allow protocol=UDP localport=3000

echo.
echo ========================================
echo 防火墙规则已添加！
echo ========================================
echo.
echo 现在其他设备应该可以连接了。
echo.
echo 如果还是无法连接，请尝试：
echo 1. 临时关闭防火墙测试
echo 2. 检查杀毒软件是否阻止
echo 3. 确认所有设备在同一WiFi网络
echo.
pause
