*** Settings ***
    Documentation        验证 gateway.dbc 中 LightMsg.TailLight（尾灯）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN LightMsg.TailLight 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 LightMsg.TailLight（尾灯）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_034] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / LightMsg (0x107)
    [Teardown]    Log    [TC_CAN_034] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.LightMsg.TailLight
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.LightMsg}    ${CAN.Gateway.LightMsg.TailLight}    >= 0
    Log    CAN.Gateway.LightMsg.TailLight 断言通过: >= 0

*** Keywords ***
