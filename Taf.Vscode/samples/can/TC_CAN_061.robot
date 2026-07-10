*** Settings ***
    Documentation        验证 gateway.dbc 中 MirrorMsg.MirrorFoldL（左镜折叠）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN MirrorMsg.MirrorFoldL 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 MirrorMsg.MirrorFoldL（左镜折叠）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_061] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / MirrorMsg (0x10E)
    [Teardown]    Log    [TC_CAN_061] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.MirrorMsg.MirrorFoldL
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.MirrorMsg}    ${CAN.Gateway.MirrorMsg.MirrorFoldL}    >= 0
    Log    CAN.Gateway.MirrorMsg.MirrorFoldL 断言通过: >= 0

*** Keywords ***
