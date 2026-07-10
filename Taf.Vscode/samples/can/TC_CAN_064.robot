*** Settings ***
    Documentation        验证 gateway.dbc 中 MirrorMsg.MirrorDim（防眩目）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN MirrorMsg.MirrorDim 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 MirrorMsg.MirrorDim（防眩目）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_064] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / MirrorMsg (0x10E)
    [Teardown]    Log    [TC_CAN_064] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.MirrorMsg.MirrorDim
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.MirrorMsg}    ${CAN.Gateway.MirrorMsg.MirrorDim}    >= 0
    Log    CAN.Gateway.MirrorMsg.MirrorDim 断言通过: >= 0

*** Keywords ***
