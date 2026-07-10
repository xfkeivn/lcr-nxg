*** Settings ***
    Documentation        验证 gateway.dbc 中 MirrorMsg.MirrorHeat（后视镜加热）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN MirrorMsg.MirrorHeat 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 MirrorMsg.MirrorHeat（后视镜加热）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_063] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / MirrorMsg (0x10E)
    [Teardown]    Log    [TC_CAN_063] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.MirrorMsg.MirrorHeat
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.MirrorMsg}    ${CAN.Gateway.MirrorMsg.MirrorHeat}    >= 0
    Log    CAN.Gateway.MirrorMsg.MirrorHeat 断言通过: >= 0

*** Keywords ***
